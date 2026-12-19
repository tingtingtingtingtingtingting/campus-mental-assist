const auth = require('./auth')
const STORAGE_KEY = 'ai_session_summaries_v2'
const BOOKING_SELECTION_KEY = 'booking_summary_selection_v2'

function scopedKey(key) {
  const session = auth.getSession()
  return key + '_' + (session ? session.studentId : 'local')
}

function listSummaries() {
  const rows = wx.getStorageSync(scopedKey(STORAGE_KEY))
  return Array.isArray(rows) ? rows : []
}

function saveSummary(summary) {
  const rows = listSummaries().filter(item => item.id !== summary.id)
  rows.unshift(summary)
  wx.setStorageSync(scopedKey(STORAGE_KEY), rows)
  return rows
}

function getSelectedIds() {
  const ids = wx.getStorageSync(scopedKey(BOOKING_SELECTION_KEY))
  return Array.isArray(ids) ? ids : []
}

function setSelectedIds(ids) {
  wx.setStorageSync(scopedKey(BOOKING_SELECTION_KEY), ids)
}

module.exports = { listSummaries, saveSummary, getSelectedIds, setSelectedIds }
