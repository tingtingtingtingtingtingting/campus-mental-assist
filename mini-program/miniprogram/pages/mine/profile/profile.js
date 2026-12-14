const app = getApp()
const auth = require('../../../utils/auth')
const userProfile = require('../../../utils/userProfile')

Page({
  data: {
    account: '',
    nickname: '',
    avatarUrl: '/images/icons/avatar.png'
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
