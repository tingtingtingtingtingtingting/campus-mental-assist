const {
  getSelectedIds,
  setSelectedIds,
} = require("../../../../utils/sessionSummaries");
const bookingData = require("../../../../utils/consultationData");

Page({
  data: {
    selectMode: false,
    summaries: [],
    selectedIds: [],
    selectedCount: 0,
    loading: false,
  },

  onLoad(options) {
    this.setData({ selectMode: options.mode === "select" });
  },

  async onShow() {
    this.setData({ loading: true });
    try {
      const summaries = await bookingData.listSummaries();
      const available = new Set(summaries.map((item) => item.id));
      const selectedIds = getSelectedIds().filter((id) => available.has(id));
      const rows = summaries.map((item) => ({
        ...item,
        selected: selectedIds.includes(item.id),
        emotionText: (item.labels || []).join(" · "),
      }));
      this.setData({
        summaries: rows,
        selectedIds,
        selectedCount: selectedIds.length,
      });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  onSummaryTap(event) {
    const id = event.currentTarget.dataset.id;
    if (!this.data.selectMode) return this.showSummary(id);
    const selected = new Set(this.data.selectedIds);
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    const selectedIds = Array.from(selected);
    this.setData({
      selectedIds,
      selectedCount: selectedIds.length,
      summaries: this.data.summaries.map((item) => ({
        ...item,
        selected: selected.has(item.id),
      })),
    });
  },

  previewSummary(event) {
    this.showSummary(event.currentTarget.dataset.id);
  },

  async showSummary(id) {
    try {
      const item = await bookingData.summaryDetail(id);
      wx.showModal({
        title: item.title,
        content: item.text,
        showCancel: false,
        confirmText: "关闭",
      });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },

  confirmDelete(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: "删除这份小结？",
      content: "删除后无法在我的小结中恢复。已随预约共享的副本可在我的预约中撤回授权。",
      confirmText: "删除",
      confirmColor: "#b54444",
      success: ({ confirm }) => {
        if (confirm) this.deleteSummary(id);
      },
    });
  },

  async deleteSummary(id) {
    try {
      await bookingData.deleteSummary(id);
      setSelectedIds(getSelectedIds().filter((selected) => selected !== id));
      this.setData({ summaries: this.data.summaries.filter((item) => item.id !== id) });
      wx.showToast({ title: "小结已删除", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },

  confirmSelection() {
    setSelectedIds(this.data.selectedIds);
    wx.navigateBack();
  },

  goChat() {
    wx.switchTab({ url: "/pages/ai-consult/home/home" });
  },
});
