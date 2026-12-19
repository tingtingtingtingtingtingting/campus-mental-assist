// pages/mine/mine.js
var app = getApp()
const userProfile = require('../../../utils/userProfile')
const db = require('../../../utils/localData')
const { listSummaries } = require('../../../utils/sessionSummaries')
const auth = require('../../../utils/auth')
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
    subscriptionEnabled: true
  },

  // 获取用户统计数据
  async getUserStats() {
    try {
      const openid = await this.getOpenId()
      const [treeHoleRes, consultRes] = await Promise.all([
        db.collection('topic').where({ _openid: openid, hidden: db.command.neq(true) }).count(),
        db.collection('appointments').where({ openid }).count()
      ])

      this.setData({
        stats: {
          assessmentCount: listAssessments().length,
          treeHoleCount: treeHoleRes.total || 0,
          consultCount: consultRes.total || 0,
          aiChatCount: listSummaries().length
        }
      })
    } catch (error) {
      console.error('获取统计数据失败:', error)
    }
  },

  getLatestAssessment() {
    const latest = listAssessments()[0]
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
    this.loadSubscriptionSetting()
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

  // 加载订阅设置
  loadSubscriptionSetting() {
    const enabled = wx.getStorageSync('subscriptionEnabled')
    this.setData({ subscriptionEnabled: enabled !== false })
  },

  // 切换订阅通知
  toggleSubscription(e) {
    const enabled = e.detail.value
    this.setData({ subscriptionEnabled: enabled })
    wx.setStorageSync('subscriptionEnabled', enabled)
    
    if (enabled) {
      // 请求订阅消息权限
      this.requestSubscription()
    }
  },

  // 请求订阅消息权限
  requestSubscription() {
    wx.requestSubscribeMessage({
      tmplIds: [
        '你的测评提醒模板ID',
        '你的咨询预约模板ID',
        '你的树洞回复模板ID',
        '你的每日打卡模板ID'
      ],
      success: (res) => {
        console.log('订阅成功:', res)
        wx.showToast({ title: '已开启消息通知', icon: 'success' })
      },
      fail: (err) => {
        console.error('订阅失败:', err)
        wx.showToast({ title: '订阅失败', icon: 'none' })
      }
    })
  },

  // 管理订阅设置
  manageSubscriptions() {
    wx.showModal({
      title: '消息通知',
      content: '开启后将接收测评提醒、咨询预约通知、树洞回复提醒等消息',
      showCancel: false,
      confirmText: '知道了'
    })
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
