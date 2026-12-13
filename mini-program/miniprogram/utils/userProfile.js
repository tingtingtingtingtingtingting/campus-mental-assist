/**
 * 同步用户资料到云库 userInfo（需部署 get_userinfo 云函数）
 */
const PRIVACY_VERSION = 'v1'

function syncProfile(fields) {
  if (!wx.cloud) return
  wx.cloud.callFunction({
    name: 'get_userinfo',
    data: fields || {},
    fail: () => {},
  })
}

function syncFromLocal() {
  let nickName = ''
  let avatarUrl = ''
  try {
    nickName = wx.getStorageSync('userNickname') || ''
    avatarUrl = wx.getStorageSync('userAvatarUrl') || ''
  } catch (e) {}
  if (!nickName && !avatarUrl) return
  syncProfile({ nickName, avatarUrl })
}

function syncPrivacyAgreed() {
  syncProfile({
    privacy_version: PRIVACY_VERSION,
    privacy_agreed_at: Date.now(),
  })
}

function checkCanPost(callback) {
  checkAccountStatus(callback, 'post')
}

function checkAccountStatus(callback, scene) {
  if (!wx.cloud) {
    callback(true)
    return
  }
  wx.cloud.callFunction({
    name: 'get_userinfo',
    data: { checkStatusOnly: true },
    success(res) {
      const r = (res.result && res.result.data) || {}
      const status = r.status || 'normal'
      if (status === 'frozen') {
        wx.showModal({
          title: '账号受限',
          content: '您的账号已被限制使用，如有疑问请联系心理中心。',
          showCancel: false,
        })
        callback(false)
        return
      }
      if (status === 'muted' && (scene === 'post' || scene === 'booking')) {
        wx.showModal({
          title: scene === 'booking' ? '无法预约' : '无法发布',
          content:
            scene === 'booking'
              ? '您的账号已被限制发言/预约，如有疑问请联系心理中心。'
              : '您的账号已被限制发言，如有疑问请联系心理中心。',
          showCancel: false,
        })
        callback(false)
        return
      }
      callback(true)
    },
    fail() {
      callback(true)
    },
  })
}

module.exports = {
  PRIVACY_VERSION,
  syncProfile,
  syncFromLocal,
  syncPrivacyAgreed,
  checkCanPost,
  checkAccountStatus,
}
