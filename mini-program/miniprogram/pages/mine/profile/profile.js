const auth = require('../../../utils/auth')

Page({
  data: {
    account: '',
    nickname: '',
    avatarUrl: '/images/icons/avatar.png',
    avatarMediaId: null,
    avatarChanged: false,
    version: 1,
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    showCurrent: false,
    showNew: false,
    showConfirm: false,
    busy: false
  },

  async onLoad() {
    const session = auth.getSession()
    if (!session) {
      wx.reLaunch({ url: '/pages/auth/login/login' })
      return
    }
    this.setData({ account: session.account })
    try {
      const profile = await auth.loadProfile()
      this.setData({
        nickname: profile.nickname || '',
        avatarUrl: profile.avatarUrl || '/images/icons/avatar.png',
        avatarMediaId: profile.avatarMediaId || null,
        version: profile.version
      })
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' })
    }
  },

  onChooseAvatar(event) {
    if (event.detail.avatarUrl) this.setData({ avatarUrl: event.detail.avatarUrl, avatarChanged: true })
  },

  onNicknameInput(event) { this.setData({ nickname: event.detail.value }) },
  onCurrentInput(event) { this.setData({ currentPassword: event.detail.value }) },
  onNewInput(event) { this.setData({ newPassword: event.detail.value }) },
  onConfirmInput(event) { this.setData({ confirmPassword: event.detail.value }) },
  toggleCurrent() { this.setData({ showCurrent: !this.data.showCurrent }) },
  toggleNew() { this.setData({ showNew: !this.data.showNew }) },
  toggleConfirm() { this.setData({ showConfirm: !this.data.showConfirm }) },

  async submitPassword() {
    if (this.data.busy) return
    const { currentPassword, newPassword, confirmPassword } = this.data
    if (!currentPassword || newPassword.length < 8 || newPassword !== confirmPassword) {
      wx.showToast({ title: '请输入原密码及一致的新密码（至少8位）', icon: 'none' })
      return
    }
    this.setData({ busy: true })
    try {
      await auth.request('/auth/change-password', { method: 'POST', data: { currentPassword, newPassword } })
      auth.clearSession()
      wx.showToast({ title: '密码修改成功，请重新登录', icon: 'none' })
      wx.reLaunch({ url: '/pages/auth/login/login' })
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' })
    } finally {
      this.setData({ busy: false, currentPassword: '', newPassword: '', confirmPassword: '' })
    }
  },

  async saveProfile() {
    if (this.data.busy) return
    const nickname = this.data.nickname.trim()
    if (!nickname) {
      wx.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }
    this.setData({ busy: true })
    try {
      let avatarMediaId = this.data.avatarMediaId
      if (this.data.avatarChanged) {
        avatarMediaId = (await auth.upload(this.data.avatarUrl, 'AVATAR')).id
      }
      const profile = await auth.request('/me/profile', {
        method: 'PATCH',
        data: { nickname, avatarMediaId, version: this.data.version }
      })
      auth.updateProfile(profile)
      await auth.loadProfile()
      wx.showToast({ title: '个人资料已保存', icon: 'success' })
      wx.navigateBack()
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' })
    } finally {
      this.setData({ busy: false })
    }
  }
})
