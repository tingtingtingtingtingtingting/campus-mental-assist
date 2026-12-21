const auth = require("./auth");
const BOOKING_SELECTION_KEY = "booking_summary_selection_v2";

function scopedKey() {
  const session = auth.getSession();
  return BOOKING_SELECTION_KEY + "_" + (session ? session.studentId : "local");
}

function getSelectedIds() {
  const ids = wx.getStorageSync(scopedKey());
  return Array.isArray(ids) ? ids : [];
}

function setSelectedIds(ids) {
  wx.setStorageSync(scopedKey(), ids);
}

module.exports = { getSelectedIds, setSelectedIds };
