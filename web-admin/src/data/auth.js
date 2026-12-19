import { reactive } from 'vue'

const sessionKey = 'campus-workspace-session-v3'
const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')
const saved = (() => {
  try {
    const user = JSON.parse(sessionStorage.getItem(sessionKey))
    return user?.accessToken && ['TEACHER', 'ADMIN'].includes(user.role) ? user : null
  } catch {
    return null
  }
})()

export const session = reactive({ user: saved })
let refreshPromise = null
let verifiedToken = null

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

function persistUser(user) {
  session.user = user
  if (user) sessionStorage.setItem(sessionKey, JSON.stringify(user))
  else sessionStorage.removeItem(sessionKey)
}

function applyLogin(result) {
  if (!['TEACHER', 'ADMIN'].includes(result.role)) {
    throw new ApiError('该账号不能登录 Web 端', 403, 'FORBIDDEN')
  }
  const user = {
    ...result.profile,
    role: result.role,
    accountId: result.accountId,
    teacherId: result.teacherId,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    hasTeacherProfile: result.role === 'TEACHER' && Boolean(result.teacherId),
  }
  persistUser(user)
  verifiedToken = user.accessToken
}

export function updateProfile(profile) {
  if (!session.user) return
  const { accessToken, refreshToken } = session.user
  persistUser({
    ...profile,
    accessToken,
    refreshToken,
    hasTeacherProfile: profile.role === 'TEACHER' && Boolean(profile.teacherId),
  })
}

export function mediaUrl(path) {
  if (/^https?:\/\//.test(apiBase)) return new URL(path, apiBase).href
  return path
}

function expireSession() {
  persistUser(null)
  verifiedToken = null
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    const redirect = window.location.pathname + window.location.search
    window.location.replace('/login?redirect=' + encodeURIComponent(redirect))
  }
}

async function rawRequest(path, options = {}, accessToken) {
  const { method = 'GET', body, headers = {}, ...rest } = options
  const form = typeof FormData !== 'undefined' && body instanceof FormData
  const requestHeaders = new Headers(headers)
  if (accessToken) requestHeaders.set('Authorization', 'Bearer ' + accessToken)
  if (body !== undefined && !form) requestHeaders.set('Content-Type', 'application/json')
  let result
  try {
    result = await fetch(apiBase + path, {
      ...rest,
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('无法连接后端服务，请检查网络', 0, 'NETWORK_ERROR')
  }
  const payload = await result.json().catch(() => null)
  if (!result.ok || payload?.code !== 'OK') {
    throw new ApiError(
      payload?.message || '请求失败，请重试',
      result.status,
      payload?.code,
      payload?.details,
    )
  }
  return payload.data
}

async function refreshSession(expectedToken) {
  if (!session.user) throw new ApiError('请重新登录', 401, 'TOKEN_EXPIRED')
  if (session.user.accessToken !== expectedToken) return session.user.accessToken
  if (!refreshPromise) {
    const refreshToken = session.user.refreshToken
    refreshPromise = rawRequest('/auth/refresh', {
      method: 'POST',
      body: { refreshToken, clientType: 'WEB' },
    })
      .then((result) => {
        if (session.user?.refreshToken !== refreshToken)
          throw new ApiError('会话已经变更', 401, 'TOKEN_EXPIRED')
        applyLogin(result)
        return session.user.accessToken
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function apiRequest(path, options = {}) {
  const accessToken = session.user?.accessToken
  if (!accessToken) throw new ApiError('请先登录', 401, 'UNAUTHENTICATED')
  try {
    return await rawRequest(path, options, accessToken)
  } catch (error) {
    if (error.code === 'ACCOUNT_DISABLED') {
      expireSession()
      throw error
    }
    if (error.status !== 401 || !['UNAUTHENTICATED', 'TOKEN_EXPIRED'].includes(error.code))
      throw error
    let next
    try {
      next = await refreshSession(accessToken)
    } catch (refreshError) {
      if (refreshError.status === 401 || refreshError.status === 403) expireSession()
      throw refreshError
    }
    try {
      return await rawRequest(path, options, next)
    } catch (retryError) {
      if (['UNAUTHENTICATED', 'TOKEN_EXPIRED', 'ACCOUNT_DISABLED'].includes(retryError.code))
        expireSession()
      throw retryError
    }
  }
}

export async function signIn(account, password) {
  const result = await rawRequest('/auth/login', {
    method: 'POST',
    body: { account, password, clientType: 'WEB' },
  })
  applyLogin(result)
  return true
}

export async function ensureSession() {
  if (!session.user?.accessToken) return false
  if (verifiedToken === session.user.accessToken) return true
  try {
    updateProfile(await apiRequest('/me'))
    verifiedToken = session.user?.accessToken
    return true
  } catch {
    persistUser(null)
    return false
  }
}

export async function signOut() {
  try {
    if (session.user?.accessToken) await apiRequest('/auth/logout', { method: 'POST' })
  } finally {
    persistUser(null)
    verifiedToken = null
  }
}

export function canAccessStudent() {
  return session.user?.role === 'TEACHER' && Boolean(session.user?.hasTeacherProfile)
}

export function clearLocalSession() {
  persistUser(null)
  verifiedToken = null
}
