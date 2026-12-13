var that
// const db = wx.cloud.database()  // 云开发已过期，暂时注释;
const app = getApp()
const userProfile = require('../../../utils/userProfile')

Page({

  /**
   * 页面的初始数据
   */
  data: {
    id: '',
    openid: '',
    content: '',
    currentOpenid: '',
    user: {
      avatarUrl: '',
      nickName: ''
    }
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function(options) {
    that = this;
    that.data.id = options.id;
    that.data.openid = options.openid;
    this.loadUserProfile()
    this.ensureOpenid()
  },

  loadUserProfile() {
    this.setData({
      user: {
        nickName: wx.getStorageSync('userNickname') || '',
        avatarUrl: wx.getStorageSync('userAvatarUrl') || ''
      }
    })
    userProfile.syncFromLocal()
  },

  ensureOpenid() {
    if (app.globalData.openid) {
      this.setData({ currentOpenid: app.globalData.openid })
      return
    }
    wx.cloud.callFunction({
      name: 'login',
      success: (res) => {
        const openid = res.result?.openid || res.result?.openId || ''
        if (!openid) return
        app.globalData.openid = openid
        this.setData({ currentOpenid: openid })
      }
    })
  },

  bindKeyInput(e) {
    that.data.content = e.detail.value;
    console.log("内容：" + that.data.content)

  },

  saveReplay: function() {
    db.collection('replay').add({
      data: {
        content: that.data.content,
        date: new Date(),
        r_id: that.data.id,
        u_id: that.data.openid,
        postOwnerOpenid: that.data.openid,
        commentOpenid: that.data.currentOpenid || app.globalData.openid || '',
        user: that.data.user || {}
      },
      success: function(res) {
        wx.showToast({
          title: '发射成功',
        })
        setTimeout(function() {
          wx.navigateBack({
            delta: 1
          })
        }, 1500)

      },
      fail: console.error
    })
  }

})