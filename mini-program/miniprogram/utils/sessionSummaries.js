const STORAGE_KEY = 'ai_session_summaries_v1'
const BOOKING_SELECTION_KEY = 'booking_summary_selection_v1'

function listSummaries() {
  const rows = wx.getStorageSync(STORAGE_KEY)
  return Array.isArray(rows) ? rows : []
}

function saveSummary(summary) {
  const rows = listSummaries().filter(item => item.id !== summary.id)
  rows.unshift(summary)
  wx.setStorageSync(STORAGE_KEY, rows)
  return rows
}

function getSelectedIds() {
  const ids = wx.getStorageSync(BOOKING_SELECTION_KEY)
  return Array.isArray(ids) ? ids : []
}

function setSelectedIds(ids) {
  wx.setStorageSync(BOOKING_SELECTION_KEY, ids)
}

module.exports = { listSummaries, saveSummary, getSelectedIds, setSelectedIds }
