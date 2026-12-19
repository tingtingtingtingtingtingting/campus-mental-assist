const SESSION_KEY = 'student_session_v2'
const API_BASE = 'http://127.0.0.1:8080/api/v1'
let refreshPromise = null

function getSession() {
  try {
    const value = wx.getStorageSync(SESSION_KEY)
    return value && value.role === 'STUDENT' && value.accessToken ? value : null
  } catch (error) {
    return null
  }
}

function updateProfile(profile) {
  const session = getSession()
  if (!session) return
  wx.setStorageSync(SESSION_KEY, { ...session, profile })
  wx.setStorageSync('userNickname', profile.nickname || '')
}

function saveLogin(result) {
  if (result.role !== 'STUDENT' || !result.studentId) throw new Error('请使用学生账号登录')
  const previous = getSession()
  if (!previous || previous.studentId !== result.studentId) {
    wx.removeStorageSync('userAvatarUrl')
    wx.removeStorageSync('openid')
    wx.removeStorageSync('campus_local_user_id')
  }
  wx.setStorageSync(SESSION_KEY, {
    account: result.profile.account,
    studentId: result.studentId,
    accountId: result.accountId,
    role: result.role,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    profile: result.profile
  })
  updateProfile(result.profile)
  const app = getApp()
  if (app && app.globalData) {
    app.globalData.userInfo = { nickName: result.profile.nickname || '', avatarUrl: wx.getStorageSync('userAvatarUrl') || '' }
    app.globalData.openid = result.studentId
  }
}

function clearSession() {
  wx.removeStorageSync(SESSION_KEY)
  wx.removeStorageSync('student_preview_session_v1')
  wx.removeStorageSync('userNickname')
  wx.removeStorageSync('userAvatarUrl')
  wx.removeStorageSync('openid')
  wx.removeStorageSync('campus_local_user_id')
  const app = getApp()
  if (app && app.globalData) {
    app.globalData.userInfo = { nickName: '', avatarUrl: '' }
    app.globalData.openid = ''
  }
}

function apiError(response) {
  let payload = response.data
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload) } catch (error) { payload = {} }
  }
  if (response.statusCode >= 200 && response.statusCode < 300 && payload && payload.code === 'OK') {
    return payload.data
  }
  const error = new Error(payload && payload.message || '请求失败，请重试')
  error.status = response.statusCode
  error.code = payload && payload.code
  throw error
}

function rawRequest(path, options = {}, token) {
  return new Promise((resolve, reject) => {
    const header = { 'Content-Type': 'application/json', ...(options.header || {}) }
    if (token) header.Authorization = 'Bearer ' + token
    wx.request({
      url: API_BASE + path,
      method: options.method || 'GET',
      data: options.data,
      header,
      timeout: 15000,
      success(response) {
        try { resolve(apiError(response)) } catch (error) { reject(error) }
      },
      fail() { reject(new Error('无法连接后端服务，请检查开发环境')) }
    })
  })
}

async function refresh(expectedToken) {
  const session = getSession()
  if (!session) throw new Error('请重新登录')
  if (session.accessToken !== expectedToken) return session.accessToken
  if (!refreshPromise) {
    refreshPromise = rawRequest('/auth/refresh', {
      method: 'POST', data: { refreshToken: session.refreshToken, clientType: 'MINI_PROGRAM' }
    }).then(result => {
      if (getSession()?.refreshToken !== session.refreshToken) throw new Error('会话已经变更')
      saveLogin(result)
      return getSession().accessToken
    }).finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

async function withToken(operation) {
  const session = getSession()
  if (!session) throw new Error('请先登录')
  try {
    return await operation(session.accessToken)
  } catch (error) {
    if (error.code === 'ACCOUNT_DISABLED') {
      clearSession()
      wx.reLaunch({ url: '/pages/auth/login/login' })
      throw error
    }
    if (error.status !== 401 || !['TOKEN_EXPIRED','UNAUTHENTICATED'].includes(error.code)) throw error
    let token
    try { token = await refresh(session.accessToken) }
    catch (refreshError) {
      if (refreshError.status === 401 || refreshError.status === 403) {
        clearSession()
        wx.reLaunch({ url: '/pages/auth/login/login' })
      }
      throw refreshError
    }
    try { return await operation(token) }
    catch (retryError) {
      if (['ACCOUNT_DISABLED','TOKEN_EXPIRED','UNAUTHENTICATED'].includes(retryError.code)) {
        clearSession()
        wx.reLaunch({ url: '/pages/auth/login/login' })
      }
      throw retryError
    }
  }
}

function request(path, options) {
  return withToken(token => rawRequest(path, options, token))
}

function upload(filePath, purpose) {
  return withToken(token => new Promise((resolve, reject) => {
    wx.uploadFile({
      url: API_BASE + '/media',
      filePath,
      name: 'file',
      formData: { purpose },
      header: { Authorization: 'Bearer ' + token },
      success(response) {
        try { resolve(apiError(response)) } catch (error) { reject(error) }
      },
      fail() { reject(new Error('文件上传失败，请重试')) }
    })
  }))
}

function absoluteMediaUrl(url) {
  return url.startsWith('/') ? API_BASE.replace('/api/v1', '') + url : url
}

async function loadProfile() {
  const profile = await request('/me')
  updateProfile(profile)
  let avatarUrl = ''
  if (profile.avatarMediaId) {
    const access = await request('/media/' + encodeURIComponent(profile.avatarMediaId) + '/access')
    if (!access.requiresAuthorization) avatarUrl = absoluteMediaUrl(access.url)
  }
  wx.setStorageSync('userAvatarUrl', avatarUrl)
  const app = getApp()
  if (app && app.globalData) app.globalData.userInfo = { nickName: profile.nickname || '', avatarUrl }
  return { ...profile, avatarUrl }
}

async function login(account, password) {
  const result = await rawRequest('/auth/login', {
    method: 'POST', data: { account, password, clientType: 'MINI_PROGRAM' }
  })
  saveLogin(result)
  return result
}

async function logout() {
  try { if (getSession()) await request('/auth/logout', { method: 'POST' }) }
  finally { clearSession() }
}

module.exports = { getSession, login, logout, request, upload, loadProfile, updateProfile, clearSession, absoluteMediaUrl }
