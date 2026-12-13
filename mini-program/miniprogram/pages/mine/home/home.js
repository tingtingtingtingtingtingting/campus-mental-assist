// pages/mine/mine.js
var app = getApp()
const userProfile = require('../../../utils/userProfile')
const db = wx.cloud.database()

Page({
  data: {
    userLogoSrc: "../../../images/logo.png",
    userInfo: {},
    backgroundImageUrl: '',
    hasUserInfo: false,
    canIUseGetUserProfile: false,
    avatarUrl: 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0',
    nickname: '',
    // 数据统计
    stats: {
      assessmentCount: 0,
      treeHoleCount: 0,
      consultCount: 0,
      aiChatCount: 0
    },
    // 心理健康状态
    mentalStatus: {
      level: 'good',
      label: '良好'
    },
    latestAssessment: '暂无',
    // 订阅通知设置
    subscriptionEnabled: true
  },

  // 获取背景图片URL
  getBackgroundImageUrl: function() {
    wx.cloud.getTempFileURL({
      fileList: ['cloud://a-1007-d9gnmp4sr92f08284/mine-background/用户背景.jpg'],
      success: res => {
        this.setData({ backgroundImageUrl: res.fileList[0].tempFileURL });
      },
      fail: err => console.error('获取图片失败', err)
    });
  },

  // 获取用户统计数据
  async getUserStats() {
    try {
      const openid = await this.getOpenId()
      const [assessmentRes, treeHoleRes, consultRes, aiChatRes] = await Promise.all([
        db.collection('mytest').where({ userid: openid }).count(),
        db.collection('topic').where({ _openid: openid, hidden: db.command.neq(true) }).count(),
        db.collection('appointments').where({ openid }).count(),
        db.collection('ai_session_digest').where({ openid }).count()
      ])

      this.setData({
        stats: {
          assessmentCount: assessmentRes.total || 0,
          treeHoleCount: treeHoleRes.total || 0,
          consultCount: consultRes.total || 0,
          aiChatCount: aiChatRes.total || 0
        }
      })
    } catch (error) {
      console.error('获取统计数据失败:', error)
    }
  },

  // 获取最近测评记录
  async getLatestAssessment() {
    try {
      const openid = await this.getOpenId()
      const res = await db.collection('mytest')
        .where({ userid: openid })
        .orderBy('create_time', 'desc')
        .limit(1)
        .get()

      if (res.data.length > 0) {
        const latest = res.data[0]
        const timestamp = Number(latest.create_time) || Date.now()
        const date = new Date(timestamp)
        this.setData({
          latestAssessment: `${date.getMonth() + 1}月${date.getDate()}日 ${latest.q_name || '测评'}`,
          mentalStatus: this.analyzeAssessmentResult({
            totalScore: latest.score,
            scaleName: latest.q_name
          })
        })
      }
    } catch (error) {
      console.error('获取最近测评失败:', error)
    }
  },

  // 分析测评结果
  analyzeAssessmentResult: function(assessment) {
    const score = assessment.totalScore || 0
    let level = 'good'
    let label = '良好'

    if (assessment.scaleName && assessment.scaleName.includes('抑郁')) {
      if (score >= 20) { level = 'danger'; label = '需要关注' }
      else if (score >= 10) { level = 'warning'; label = '轻度抑郁' }
    } else if (assessment.scaleName && assessment.scaleName.includes('焦虑')) {
      if (score >= 15) { level = 'danger'; label = '需要关注' }
      else if (score >= 8) { level = 'warning'; label = '轻度焦虑' }
    } else {
      if (score >= 70) { level = 'danger'; label = '需要关注' }
      else if (score >= 40) { level = 'warning'; label = '轻度困扰' }
    }

    return { level, label }
  },

  // 获取 openid
  getOpenId() {
    if (app.globalData.openid) {
      return Promise.resolve(app.globalData.openid)
    }

    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'login',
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
    this.getBackgroundImageUrl();
    this.loadUserInfo();
    userProfile.syncFromLocal();
    
    if (wx.getUserProfile) {
      this.setData({ canIUseGetUserProfile: true })
    }

    // 加载订阅设置
    this.loadSubscriptionSetting()
  },

  // 生命周期函数--监听页面显示
  onShow: function() {
    userProfile.syncFromLocal();
    this.getUserStats()
    this.getLatestAssessment()
  },

  getUserProfile(e) {
    wx.getUserProfile({
      desc: '用于完善会员资料',
      success: (res) => {
        this.setData({ userInfo: res.userInfo, hasUserInfo: true })
        this.saveUserInfo()
      }
    })
  },

  getUserInfo(e) {
    this.setData({ userInfo: e.detail.userInfo, hasUserInfo: true })
  },

  onChooseAvatar(e) {
    const { avatarUrl } = e.detail
    this.setData({ avatarUrl, 'userInfo.avatarUrl': avatarUrl })
    this.saveUserInfo()
    userProfile.syncProfile({ nickName: this.data.nickname, avatarUrl })
  },

  onNicknameInput(e) {
    this.setData({ nickname: e.detail.value, 'userInfo.nickName': e.detail.value })
  },

  onNicknameBlur(e) {
    this.setData({ nickname: e.detail.value, 'userInfo.nickName': e.detail.value })
    this.saveUserInfo()
    userProfile.syncProfile({ nickName: this.data.nickname, avatarUrl: this.data.avatarUrl })
  },

  loadUserInfo() {
    try {
      const savedAvatarUrl = wx.getStorageSync('userAvatarUrl')
      const savedNickname = wx.getStorageSync('userNickname')
      
      if (savedAvatarUrl) {
        this.setData({ avatarUrl: savedAvatarUrl, 'userInfo.avatarUrl': savedAvatarUrl })
      }
      
      if (savedNickname) {
        this.setData({ nickname: savedNickname, 'userInfo.nickName': savedNickname })
      }
    } catch (error) {
      console.error('加载用户信息失败:', error)
    }
  },

  saveUserInfo() {
    try {
      wx.setStorageSync('userAvatarUrl', this.data.avatarUrl)
      wx.setStorageSync('userNickname', this.data.nickname)
    } catch (error) {
      console.error('保存用户信息失败:', error)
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

  onPullDownRefresh: function() {
    this.getUserStats()
    this.getLatestAssessment()
    wx.stopPullDownRefresh()
  }
})