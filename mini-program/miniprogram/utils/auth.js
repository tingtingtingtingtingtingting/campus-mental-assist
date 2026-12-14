const SESSION_KEY = 'student_preview_session_v1'

function getSession() {
  try {
    const session = wx.getStorageSync(SESSION_KEY)
    return session && session.account ? session : null
  } catch (error) {
    return null
  }
}

function savePreviewSession(account) {
  const session = { account, role: 'STUDENT', createdAt: Date.now() }
  wx.setStorageSync(SESSION_KEY, session)
  return session
}

function clearPreviewSession() {
  wx.removeStorageSync(SESSION_KEY)
}

module.exports = { getSession, savePreviewSession, clearPreviewSession }
