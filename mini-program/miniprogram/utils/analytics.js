function log(type, meta) {
  if (!wx.cloud) return
  wx.cloud.callFunction({
    name: 'log_analytics',
    data: { type, meta: meta || {} },
    fail: () => {}
  })
}

function logPageViewOnce(key) {
  const k = 'pv_' + key
  try {
    if (wx.getStorageSync(k)) return
    wx.setStorageSync(k, '1')
  } catch (e) {
    return
  }
  log('page_view', { key })
}

module.exports = { log, logPageViewOnce }
