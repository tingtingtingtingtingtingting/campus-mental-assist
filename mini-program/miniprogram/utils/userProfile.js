const PRIVACY_VERSION = 'v1'

function syncProfile(fields = {}) {
  if (fields.nickName !== undefined) wx.setStorageSync('userNickname', fields.nickName)
  if (fields.avatarUrl !== undefined) wx.setStorageSync('userAvatarUrl', fields.avatarUrl)
}

function syncFromLocal() {
  return {
    nickName: wx.getStorageSync('userNickname') || '',
    avatarUrl: wx.getStorageSync('userAvatarUrl') || ''
  }
}

function syncPrivacyAgreed() {
  wx.setStorageSync('privacyAgreement', { version: PRIVACY_VERSION, agreedAt: Date.now() })
}

function checkAccountStatus(callback) { callback(true) }
function checkCanPost(callback) { checkAccountStatus(callback) }

module.exports = { PRIVACY_VERSION, syncProfile, syncFromLocal, syncPrivacyAgreed, checkCanPost, checkAccountStatus }
