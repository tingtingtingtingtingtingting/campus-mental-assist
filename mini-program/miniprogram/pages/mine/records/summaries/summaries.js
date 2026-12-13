const { listSummaries, getSelectedIds, setSelectedIds } = require('../../../../utils/sessionSummaries')

Page({
  data: { selectMode: false, summaries: [], selectedIds: [], selectedCount: 0 },

  onLoad(options) {
    this.setData({ selectMode: options.mode === 'select' })
  },

  onShow() {
    const summaries = listSummaries()
    const available = new Set(summaries.map(item => item.id))
    const selectedIds = getSelectedIds().filter(id => available.has(id))
    const rows = summaries.map(item => ({ ...item, selected: selectedIds.includes(item.id), emotionText: (item.labels || []).join(' · ') }))
    this.setData({ summaries: rows, selectedIds, selectedCount: selectedIds.length })
  },

  onSummaryTap(e) {
    const id = e.currentTarget.dataset.id
    if (!this.data.selectMode) return this.showSummary(id)
    const selected = new Set(this.data.selectedIds)
    if (selected.has(id)) selected.delete(id)
    else selected.add(id)
    const selectedIds = Array.from(selected)
    this.setData({
      selectedIds,
      selectedCount: selectedIds.length,
      summaries: this.data.summaries.map(item => ({ ...item, selected: selected.has(item.id) }))
    })
  },

  previewSummary(e) {
    this.showSummary(e.currentTarget.dataset.id)
  },

  showSummary(id) {
    const item = this.data.summaries.find(row => row.id === id)
    if (!item) return
    wx.showModal({ title: item.title, content: item.text, showCancel: false, confirmText: '关闭' })
  },

  confirmSelection() {
    setSelectedIds(this.data.selectedIds)
    wx.navigateBack()
  },

  goChat() {
    wx.switchTab({ url: '/pages/ai-consult/home/home' })
  }
})
