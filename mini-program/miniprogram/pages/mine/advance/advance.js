// miniprogram/pages/mine/advance/advance.js
const db = wx.cloud.database()
const analytics = require('../../../utils/analytics')

Page({
  data: {
    canIUse: wx.canIUse('button.open-type.getUserInfo'),
    title: '',
    content: '',
    user: {}
  },

  getTextAreaContent: function (event) {
    this.setData({ content: event.detail.value })
  },

  onTitleInput: function (e) {
    this.setData({ title: e.detail.value })
  },

  formSubmit: function (e) {
    const v = e.detail.value || {}
    const title = (v['input-title'] || this.data.title || '').trim()
    const content = (v['input-content'] || this.data.content || '').trim()
    this.setData({ title, content })
    if (!title && !content) {
      wx.showToast({
        title: '请填写标题或详细描述',
        icon: 'none'
      })
      return
    }
    this.saveDataToServer()
  },

  saveDataToServer: function () {
    const that = this
    wx.showLoading({ title: '提交中', mask: true })
    wx.cloud.callFunction({
      name: 'login',
      success(openRes) {
        const r = openRes.result || {}
        const openid = r.openid || r.openId || ''
        db.collection('user_feedback')
          .add({
            data: {
              title: that.data.title,
              content: that.data.content,
              openid,
              createdAt: db.serverDate()
            },
            success() {
              analytics.log('feedback_submit', {})
              that.showTipAndSwitchTab()
            },
            fail(err) {
              console.error(err)
              wx.showToast({ title: '提交失败，请检查数据库权限', icon: 'none', duration: 3000 })
            },
            complete() {
              wx.hideLoading()
            }
          })
      },
      fail() {
        wx.hideLoading()
        wx.showToast({ title: '身份校验失败', icon: 'none' })
      }
    })
  },

  showTipAndSwitchTab: function () {
    wx.showToast({
      title: '感谢反馈，我们已收到',
      icon: 'success'
    })
    setTimeout(() => {
      wx.navigateBack({ delta: 1 })
    }, 1200)
  },

  onLoad: function () {
    this.jugdeUserLogin()
  },

  jugdeUserLogin: function () {
    const that = this
    wx.getSetting({
      success(res) {
        if (res.authSetting['scope.userInfo']) {
          wx.getUserInfo({
            success: function (res) {
              that.setData({ user: res.userInfo })
            }
          })
        }
      }
    })
  }
})
