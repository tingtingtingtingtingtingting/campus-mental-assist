// pages/test/conclusion/conclusion.js
const app = getApp()

Page({
  data: {
    // 测评结果数据
    scaleId: '',
    scaleTitle: '',
    totalScore: 0,
    maxScore: 0,
    level: '',
    levelColor: '#4ECDC4',
    levelText: { icon: '😊' },
    description: '',
    suggestion: '',
    answers: [],
    
    // 计算后的数据
    scorePercent: 0,
    riskLevel: 1, // 1-5表示风险等级
    statusText: '',
    statusColor: '',
    
    // 时间戳
    testTime: ''
  },

  onLoad: function(options) {
    console.log('[测评结果] 页面加载，参数:', options)
    
    // 解析参数（需要解码URL编码的中文字符）
    const scaleId = options.scaleId || ''
    const scaleTitle = decodeURIComponent(options.scaleTitle || '心理测评')
    const totalScore = Number(options.totalScore) || 0
    const maxScore = Number(options.maxScore) || 100
    const level = decodeURIComponent(options.level || '未知')
    const description = decodeURIComponent(options.description || '')
    const suggestion = decodeURIComponent(options.suggestion || '')
    
    // 计算得分百分比
    const scorePercent = Math.round((totalScore / maxScore) * 100)
    
    // 根据量表和分数计算风险等级
    const riskData = this.calculateRiskLevel(scaleId, totalScore, maxScore)
    
    // 格式化时间
    const testTime = new Date().toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
    
    this.setData({
      scaleId: scaleId,
      scaleTitle: scaleTitle,
      totalScore: totalScore,
      maxScore: maxScore,
      level: level,
      levelColor: riskData.color,
      levelText: riskData,
      description: description,
      suggestion: suggestion,
      scorePercent: scorePercent,
      riskLevel: riskData.level,
      statusText: riskData.status,
      statusColor: riskData.color,
      testTime: testTime
    })
    
    // 设置导航栏标题
    wx.setNavigationBarTitle({
      title: '测评报告'
    })
  },

  // 计算风险等级
  calculateRiskLevel: function(scaleId, score, maxScore) {
    const percent = (score / maxScore) * 100
    
    // 根据不同量表设置不同的阈值
    const thresholds = {
      'SAS': [
        { max: 36, level: 1, status: '心理健康', color: '#4ECDC4', icon: '😊' },
        { max: 50, level: 2, status: '轻度焦虑', color: '#FFE66D', icon: '😰' },
        { max: 59, level: 3, status: '中度焦虑', color: '#FFA07A', icon: '😨' },
        { max: 100, level: 4, status: '重度焦虑', color: '#FF6B6B', icon: '😱' }
      ],
      'PHQ-9': [
        { max: 20, level: 1, status: '心理健康', color: '#4ECDC4', icon: '😊' },
        { max: 40, level: 2, status: '轻度抑郁', color: '#FFE66D', icon: '😔' },
        { max: 60, level: 3, status: '中度抑郁', color: '#FFA07A', icon: '😢' },
        { max: 100, level: 4, status: '重度抑郁', color: '#FF6B6B', icon: '😭' }
      ],
      'GAD-7': [
        { max: 20, level: 1, status: '心理健康', color: '#4ECDC4', icon: '😊' },
        { max: 40, level: 2, status: '轻度焦虑', color: '#FFE66D', icon: '😰' },
        { max: 60, level: 3, status: '中度焦虑', color: '#FFA07A', icon: '😨' },
        { max: 100, level: 4, status: '重度焦虑', color: '#FF6B6B', icon: '😱' }
      ]
    }
    
    const scaleThresholds = thresholds[scaleId] || thresholds['SAS']
    
    for (const threshold of scaleThresholds) {
      if (percent <= threshold.max) {
        return {
          level: threshold.level,
          status: threshold.status,
          color: threshold.color
        }
      }
    }
    
    return {
      level: 4,
      status: '需要关注',
      color: '#FF6B6B'
    }
  },

  // 返回首页
  goHome: function() {
    wx.redirectTo({
      url: '/pages/test/home/home'
    })
  },

  // 重新测试
  retest: function() {
    const scaleId = this.data.scaleId
    const scaleTitle = this.data.scaleTitle
    
    wx.redirectTo({
      url: `/pages/test/test-try/test-try?scaleId=${scaleId}&title=${encodeURIComponent(scaleTitle)}`
    })
  },

  // 查看历史
  goHistory: function() {
    wx.navigateTo({
      url: '/pages/test/history/history'
    })
  },

  // 分享结果
  onShareAppMessage: function() {
    return {
      title: `我在${this.data.scaleTitle}中测试，结果是${this.data.level}，你也来试试吧！`,
      path: `/pages/test/home/home`
    }
  }
})
