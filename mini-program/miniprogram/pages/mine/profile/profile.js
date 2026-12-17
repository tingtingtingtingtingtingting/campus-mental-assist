const app = getApp()
const auth = require('../../../utils/auth')
const userProfile = require('../../../utils/userProfile')

Page({
  data: {
    account: '',
    nickname: '',
    avatarUrl: '/images/icons/avatar.png',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    showCurrent: false,
    showNew: false,
    showConfirm: false
  },

  onLoad() {
    const session = auth.getSession()
    if (!session) {
      wx.reLaunch({ url: '/pages/auth/login/login' })
      return
    }
    const profile = userProfile.syncFromLocal()
    this.setData({
      account: session.account,
      nickname: profile.nickName || '',
      avatarUrl: profile.avatarUrl || '/images/icons/avatar.png'
    })
  },

  onChooseAvatar(event) {
    this.setData({ avatarUrl: event.detail.avatarUrl })
  },

  onNicknameInput(event) {
    this.setData({ nickname: event.detail.value })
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
    // 接入 POST /auth/change-password 后由服务端验证原密码并保存新密码。
    this.setData({ currentPassword: '', newPassword: '', confirmPassword: '' })
    wx.showModal({
      title: '暂未完成修改',
      content: '账号服务尚未接入，当前密码没有变更。接入后将由服务器验证原密码并保存新密码。',
      showCancel: false,
      confirmText: '知道了'
    })
  },

  saveProfile() {
    const nickname = (this.data.nickname || '').trim()
    if (!nickname) {
      wx.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }
    const avatarUrl = this.data.avatarUrl
    userProfile.syncProfile({ nickName: nickname, avatarUrl })
    app.globalData.userInfo = { ...(app.globalData.userInfo || {}), nickName: nickname, avatarUrl }
    wx.showToast({ title: '已保存到本机', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 700)
  }
})
