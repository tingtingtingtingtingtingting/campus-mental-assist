const support = require("../../../utils/supportApi");
Page({
  data: {
    message: "",
    phone: "",
    preferredContactMethod: "",
    requests: [],
    publicContacts: [],
    serviceDescription: "",
    requestEnabled: false,
    submitting: false,
    detail: null,
    page: 0,
    hasMore: true,
  },
  onLoad(options) {
    this.detailId = options.id || "";
  },
  onShow() {
    this.refresh(true);
  },
  onPullDownRefresh() {
    this.refresh(true);
  },
  onReachBottom() {
    if (this.data.hasMore) this.refresh(false);
  },
  async refresh(reset) {
    if (this.loading) return;
    this.loading = true;
    const page = reset ? 1 : this.data.page + 1;
    try {
      const [options, result] = await Promise.all([
        support.contacts(),
        support.emergencies(page),
      ]);
      this.setData({
        publicContacts: options.publicContacts,
        serviceDescription: options.serviceDescription,
        requestEnabled: options.requestEnabled,
        requests: reset
          ? result.items
          : [...this.data.requests, ...result.items],
        page,
        hasMore: page * 20 < result.total,
      });
      if (this.detailId)
        this.setData({ detail: await support.emergency(this.detailId) });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    } finally {
      this.loading = false;
      wx.stopPullDownRefresh();
    }
  },
  onMessage(event) {
    this.setData({ message: event.detail.value });
  },
  onPhone(event) {
    this.setData({ phone: event.detail.value });
  },
  onContactMethod(event) {
    this.setData({ preferredContactMethod: event.detail.value });
  },
  call(event) {
    const phone = event.currentTarget.dataset.phone;
    if (phone) wx.makePhoneCall({ phoneNumber: phone });
  },
  async openDetail(event) {
    this.detailId = event.currentTarget.dataset.id;
    try {
      this.setData({ detail: await support.emergency(this.detailId) });
    } catch (error) {
      wx.showToast({ title: error.message, icon: "none" });
    }
  },
  closeDetail() {
    this.detailId = "";
    this.setData({ detail: null });
  },
  submit() {
    if (this.data.submitting || !this.data.requestEnabled) return;
    const input = {
      message: this.data.message.trim(),
      contactPhone: this.data.phone.trim() || null,
      preferredContactMethod: this.data.preferredContactMethod.trim() || null,
    };
    if (input.contactPhone && !/^1\d{10}$/.test(input.contactPhone)) {
      wx.showToast({ title: "手机号格式不正确", icon: "none" });
      return;
    }
    this.setData({ submitting: true });
    wx.showModal({
      title: "提交学校求助",
      content: "提交后将在学校求助队列中等待教师接收，可在此查看处理进度。",
      confirmText: "提交",
      success: async ({ confirm }) => {
        if (!confirm) {
          this.setData({ submitting: false });
          return;
        }
        try {
          const fingerprint = JSON.stringify(input);
          if (this.fingerprint !== fingerprint) {
            this.fingerprint = fingerprint;
            this.requestKey = support.key("emergency");
          }
          const result = await support.submitEmergency(input, this.requestKey);
          this.fingerprint = null;
          this.detailId = result.id;
          this.setData({
            message: "",
            phone: "",
            preferredContactMethod: "",
            detail: result,
          });
          wx.showToast({ title: "求助已提交", icon: "success" });
          await this.refresh(true);
        } catch (error) {
          wx.showToast({ title: error.message, icon: "none" });
        } finally {
          this.setData({ submitting: false });
        }
      },
      fail: () => this.setData({ submitting: false }),
    });
  },
});
