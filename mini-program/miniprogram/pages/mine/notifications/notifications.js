const support = require("../../../utils/supportApi");
Page({
  data: {
    rows: [],
    page: 0,
    hasMore: true,
    filter: "",
    showPreferences: false,
    preferences: null,
    preferenceFields: support.preferenceFields,
    busy: false,
  },
  onShow() {
    this.load(true);
  },
  onPullDownRefresh() {
    this.load(true);
  },
  onReachBottom() {
    if (this.data.hasMore) this.load(false);
  },
  async load(reset) {
    if (this.loading) {
      if (reset) this.reloadPending = true;
      return;
    }
    this.loading = true;
    const page = reset ? 1 : this.data.page + 1;
    try {
      const result = await support.notifications(
        page,
        this.data.filter === "" ? {} : { unread: this.data.filter },
      );
      this.setData({
        rows: reset ? result.items : [...this.data.rows, ...result.items],
        page,
        hasMore: page * 20 < result.total,
      });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.loading = false;
      wx.stopPullDownRefresh();
      if (this.reloadPending) {
        this.reloadPending = false;
        this.load(true);
      }
    }
  },
  changeFilter(event) {
    this.setData({ filter: event.currentTarget.dataset.filter });
    this.load(true);
  },
  async open(event) {
    const item = this.data.rows.find(
      (row) => row.id === event.currentTarget.dataset.id,
    );
    if (!item) return;
    try {
      if (!item.readAt) await support.read(item.id);
      const routes = {
        BOOKING: "/pages/consult/my-bookings/my-bookings?id=",
        EMERGENCY: "/pages/consult/emergency/emergency?id=",
        FEEDBACK: "/pages/mine/advance/advance?id=",
        TREE_POST: "/pages/tree-hole/holeDetail/holeDetail?id=",
      };
      if (routes[item.targetType])
        wx.navigateTo({
          url: routes[item.targetType] + encodeURIComponent(item.targetId),
        });
      else {
        wx.showModal({
          title: item.title,
          content: item.summary,
          showCancel: false,
        });
      }
      this.load(true);
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
  confirmDelete(event) {
    const { id } = event.currentTarget.dataset;
    wx.showModal({
      title: "删除这条通知？",
      content: "删除后将从消息列表移除，相关业务记录仍可查看。",
      confirmText: "删除",
      confirmColor: "#b34b50",
      success: ({ confirm }) => {
        if (confirm) this.deleteNotice(id);
      },
    });
  },
  async deleteNotice(id) {
    if (this.deleting) return;
    this.deleting = true;
    try {
      await support.deleteNotification(id);
      this.setData({ rows: this.data.rows.filter((row) => row.id !== id) });
      await this.load(true);
      wx.showToast({ title: "已删除", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.deleting = false;
    }
  },
  async readAll() {
    try {
      await support.readAll();
      this.load(true);
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
  async openPreferences() {
    try {
      this.setData({
        preferences: await support.preferences(),
        showPreferences: true,
      });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
  closePreferences() {
    this.setData({ showPreferences: false });
  },
  toggle(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({ ["preferences." + key]: event.detail.value });
  },
  async save() {
    if (this.data.busy) return;
    this.setData({ busy: true });
    try {
      this.setData({
        preferences: await support.savePreferences(this.data.preferences),
        showPreferences: false,
      });
      wx.showToast({ title: "偏好已保存", icon: "success" });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.setData({ busy: false });
    }
  },
});
