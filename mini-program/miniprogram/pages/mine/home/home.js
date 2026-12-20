// pages/mine/mine.js
var app = getApp()
const userProfile = require('../../../utils/userProfile')
const db = require('../../../utils/localData')
const { listSummaries } = require('../../../utils/sessionSummaries')
const auth = require('../../../utils/auth')
const support = require('../../../utils/supportApi')
const { listAssessments } = require('../../../utils/psychologyData')

Page({
  data: {
    userInfo: {},
    avatarUrl: '/images/icons/avatar.png',
    nickname: '',
    account: '',
    // 数据统计
    stats: {
      assessmentCount: 0,
      treeHoleCount: 0,
      consultCount: 0,
      aiChatCount: 0
    },
    // 心理健康状态
    mentalStatus: {
      level: 'neutral',
      label: '待评估'
    },
    latestAssessment: '暂无',
    // 订阅通知设置
    unreadNotifications: 0
  },

  // 获取用户统计数据
  async getUserStats() {
    try {
      const [treeHoleRes, consultRes, assessments] = await Promise.all([
        auth.request('/me/tree-posts?pageSize=1'),
        auth.request('/me/bookings?pageSize=1'),
        listAssessments()
      ])

      this.setData({
        stats: {
          assessmentCount: assessments.length,
          treeHoleCount: treeHoleRes.total || 0,
          consultCount: consultRes.total || 0,
          aiChatCount: listSummaries().length
        }
      })
    } catch (error) {
      console.error('获取统计数据失败:', error)
    }
  },

  async getLatestAssessment() {
    let latest
    try { latest = (await listAssessments())[0] }
    catch (error) { wx.showToast({ title: error.message, icon: 'none' }); return }
    if (latest) {
      const date = new Date(latest.submittedAt)
      this.setData({
        latestAssessment: `${date.getMonth() + 1}月${date.getDate()}日 ${latest.scaleTitle}`,
        mentalStatus: { level: 'neutral', label: latest.resultLabel || '已完成测评' }
      })
    } else {
      this.setData({ latestAssessment: '暂无测评记录', mentalStatus: { level: 'neutral', label: '待评估' } })
    }
  },

  // 获取 openid
  getOpenId() {
    if (app.globalData.openid) {
      return Promise.resolve(app.globalData.openid)
    }

    return new Promise((resolve, reject) => {
      db.invoke({
        name: 'currentUser',
        success: (res) => {
          const openid = res.result?.openid || res.result?.openId || ''
          if (!openid) {
            reject(new Error('OPENID_NOT_FOUND'))
            return
          }
          app.globalData.openid = openid
          wx.setStorageSync('openid', openid)
          resolve(openid)
        },
        fail: reject
      })
    })
  },

  // 生命周期函数--监听页面加载
  onLoad: function(options) {
    this.loadUserInfo();
    userProfile.syncFromLocal();
    
    // 加载订阅设置
  },

  // 生命周期函数--监听页面显示
  onShow: async function() {
    const session = auth.getSession()
    if (!session) {
      wx.reLaunch({ url: '/pages/auth/login/login' })
      return
    }
    this.setData({ account: session.account })
    try { await auth.loadProfile() } catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
    this.loadUserInfo()
    userProfile.syncFromLocal();
    this.getUserStats()
    this.getLatestAssessment()
    this.loadUnreadNotifications()
  },

  loadUserInfo() {
    try {
      const savedAvatarUrl = wx.getStorageSync('userAvatarUrl')
      const savedNickname = wx.getStorageSync('userNickname')
      
      this.setData({
        avatarUrl: savedAvatarUrl || '/images/icons/avatar.png',
        nickname: savedNickname || '',
        userInfo: { avatarUrl: savedAvatarUrl || '', nickName: savedNickname || '' }
      })
    } catch (error) {
      console.error('加载用户信息失败:', error)
    }
  },

  async loadUnreadNotifications() {
    try { this.setData({ unreadNotifications: await support.unreadCount() }) }
    catch (error) { this.setData({ unreadNotifications: 0 }) }
  },

  logout() {
    wx.showModal({
      title: '退出登录',
      content: '确定退出当前学生账号吗？',
      confirmText: '退出',
      success: async (result) => {
        if (!result.confirm) return
        try { await auth.logout() } catch (error) {
          wx.showToast({ title: '本机登录状态已清除', icon: 'none' })
        }
        wx.reLaunch({ url: '/pages/auth/login/login' })
      }
    })
  },

  goToAssessmentHistory() {
    wx.navigateTo({ url: '/pages/test/history/history' })
  },

  goToTreeHoleHistory() {
    wx.navigateTo({ url: '/pages/mine/records/history/history' })
  },

  goToConsultBookings() {
    wx.navigateTo({ url: '/pages/consult/my-bookings/my-bookings' })
  },

  // 跳转到心理健康状态页面
  goToMentalStatus() {
    wx.navigateTo({ url: '/pages/test/history/history' })
  },

  goToProfile() {
    wx.navigateTo({ url: '/pages/mine/profile/profile' })
  },

  onPullDownRefresh: function() {
    this.getUserStats()
    this.getLatestAssessment()
    wx.stopPullDownRefresh()
  }
})
