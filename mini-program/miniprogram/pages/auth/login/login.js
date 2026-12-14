const auth = require('../../../utils/auth')

Page({
  data: {
    account: '',
    password: '',
    passwordVisible: false,
    submitting: false
  },

  onLoad() {
    if (auth.getSession()) {
      wx.switchTab({ url: '/pages/post/home/home' })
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

  submitLogin() {
    if (this.data.submitting) return
    const account = (this.data.account || '').trim()
    const password = this.data.password || ''
    if (!account) {
      wx.showToast({ title: '请输入学生账号', icon: 'none' })
      return
    }
    if (!password) {
      wx.showToast({ title: '请输入密码', icon: 'none' })
      return
    }

    // 静态页面阶段仅模拟进入。接入 Java 后改为 POST /auth/login，
    // 由服务端校验账号、密码和 STUDENT 角色，再保存服务端令牌。
    this.setData({ submitting: true })
    auth.savePreviewSession(account)
    this.setData({ password: '' })
    wx.switchTab({
      url: '/pages/post/home/home',
      complete: () => this.setData({ submitting: false })
    })
  }
})
