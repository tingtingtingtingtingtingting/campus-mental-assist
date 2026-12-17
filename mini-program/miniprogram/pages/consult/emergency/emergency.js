const {
  listEmergency,
  createEmergency,
} = require('../../../utils/consultationData')
const labels = {
  WAITING_ACK: '待接收',
  IN_PROGRESS: '处理中',
  TRANSFERRED: '已移交',
  CLOSED: '已结束',
}

Page({
  data: { message: '', phone: '', requests: [] },
  onShow() {
    this.refresh()
  },
  refresh() {
    this.setData({
      requests: listEmergency().map((item) => ({
        ...item,
        statusText: labels[item.status],
        createdText: new Date(item.createdAt).toLocaleString(),
      })),
    })
  },
  onMessage(e) {
    this.setData({ message: e.detail.value })
  },
  onPhone(e) {
    this.setData({ phone: e.detail.value })
  },
  call() {
    wx.makePhoneCall({ phoneNumber: '01082951332' })
  },
  submit() {
    const phone = this.data.phone.trim()
    if (phone && !/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '手机号格式不正确', icon: 'none' })
      return
    }
    wx.showModal({
      title: '保存求助信息',
      content:
        '当前仅保存本机求助记录，尚未通知学校老师。如需即时帮助，请使用拨号入口或联系学校。',
      confirmText: '保存记录',
      success: ({ confirm }) => {
        if (!confirm) return
        createEmergency(this.data.message.trim(), phone)
        this.setData({ message: '', phone: '' })
        this.refresh()
      },
    })
  },
})
