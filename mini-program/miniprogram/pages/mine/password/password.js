const auth = require('../../../utils/auth')

Page({
  data: {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    showCurrent: false,
    showNew: false,
    showConfirm: false
  },

  onLoad() {
    if (!auth.getSession()) wx.reLaunch({ url: '/pages/auth/login/login' })
  },

  onCurrentInput(event) { this.setData({ currentPassword: event.detail.value }) },
  onNewInput(event) { this.setData({ newPassword: event.detail.value }) },
  onConfirmInput(event) { this.setData({ confirmPassword: event.detail.value }) },
  toggleCurrent() { this.setData({ showCurrent: !this.data.showCurrent }) },
  toggleNew() { this.setData({ showNew: !this.data.showNew }) },
  toggleConfirm() { this.setData({ showConfirm: !this.data.showConfirm }) },

  submitPassword() {
    const { currentPassword, newPassword, confirmPassword } = this.data
    if (!currentPassword || !newPassword || !confirmPassword) {
      wx.showToast({ title: '请填写完整的密码信息', icon: 'none' })
      return
    }
    if (newPassword.length < 8) {
      wx.showToast({ title: '新密码至少需要8位', icon: 'none' })
      return
    }
    if (newPassword !== confirmPassword) {
      wx.showToast({ title: '两次新密码不一致', icon: 'none' })
      return
    }
    if (newPassword === currentPassword) {
      wx.showToast({ title: '新密码不能与原密码相同', icon: 'none' })
      return
    }
    // 静态阶段不保存密码；正式接入 POST /auth/change-password 后由服务端验证原密码。
    this.setData({ currentPassword: '', newPassword: '', confirmPassword: '' })
    wx.showModal({
      title: '暂未完成修改',
      content: '账号服务尚未接入，当前密码没有变更。接入后将由服务器验证原密码并保存新密码。',
      showCancel: false,
      confirmText: '知道了'
    })
  }
})
