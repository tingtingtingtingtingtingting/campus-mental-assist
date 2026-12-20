const support = require("../../../utils/supportApi");
Page({
  data: {
    title: "",
    content: "",
    type: "",
    phone: "",
    records: [],
    detail: null,
    submitting: false,
    page: 0,
    hasMore: true,
  },
  onLoad(options) {
    this.detailId = options.id || "";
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
  onTitleInput(event) {
    this.setData({ title: event.detail.value });
  },
  getTextAreaContent(event) {
    this.setData({ content: event.detail.value });
  },
  onType(event) {
    this.setData({ type: event.detail.value });
  },
  onPhone(event) {
    this.setData({ phone: event.detail.value });
  },
  async load(reset) {
    if (this.loading) return;
    this.loading = true;
    const page = reset ? 1 : this.data.page + 1;
    try {
      const result = await support.feedback(page);
      this.setData({
        records: reset ? result.items : [...this.data.records, ...result.items],
        page,
        hasMore: page * 20 < result.total,
      });
      if (this.detailId)
        this.setData({ detail: await support.feedbackDetail(this.detailId) });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.loading = false;
      wx.stopPullDownRefresh();
    }
  },
  async openDetail(event) {
    this.detailId = event.currentTarget.dataset.id;
    try {
      this.setData({ detail: await support.feedbackDetail(this.detailId) });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
  closeDetail() {
    this.detailId = "";
    this.setData({ detail: null });
  },
  async formSubmit() {
    if (this.data.submitting) return;
    const input = {
      title: this.data.title.trim(),
      content: this.data.content.trim(),
      type: this.data.type.trim() || null,
      contactPhone: this.data.phone.trim() || null,
    };
    if (!input.title && !input.content) {
      wx.showToast({ title: "请填写标题或详细描述", icon: "none" });
      return;
    }
    this.setData({ submitting: true });
    try {
      const fingerprint = JSON.stringify(input);
      if (this.fingerprint !== fingerprint) {
        this.fingerprint = fingerprint;
        this.requestKey = support.key("feedback");
      }
      const detail = await support.submitFeedback(input, this.requestKey);
      this.fingerprint = null;
      this.detailId = detail.id;
      this.setData({ title: "", content: "", type: "", phone: "", detail });
      wx.showToast({ title: "反馈已提交", icon: "success" });
      await this.load(true);
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.setData({ submitting: false });
    }
  },
});
