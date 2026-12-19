const auth = require('../../../utils/auth')

Page({
  data: {
    account: '',
    password: '',
    passwordVisible: false,
    submitting: false
  },

  async onLoad() {
    if (!auth.getSession()) return
    this.setData({ submitting: true })
    try {
      await auth.loadProfile()
      wx.switchTab({ url: '/pages/post/home/home' })
    } catch (error) {
      this.setData({ submitting: false })
    }
  },

  onAccountInput(event) {
    this.setData({ account: event.detail.value })
  },

  onPasswordInput(event) {
    this.setData({ password: event.detail.value })
  },

  togglePasswordVisible() {
    this.setData({ passwordVisible: !this.data.passwordVisible })
  },

  async submitLogin() {
    if (this.data.submitting) return
    const account = (this.data.account || '').trim()
    const password = this.data.password || ''
    if (!account || !password) {
      wx.showToast({ title: '请输入学生账号和密码', icon: 'none' })
      return
    }
    this.setData({ submitting: true })
    try {
      await auth.login(account, password)
      this.setData({ password: '' })
      wx.switchTab({ url: '/pages/post/home/home' })
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  }
})
