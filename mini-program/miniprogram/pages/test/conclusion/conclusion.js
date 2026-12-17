// pages/test/conclusion/conclusion.js
const { getAssessment, getAssessmentAnswers } = require('../../../utils/psychologyData')
const catalog = require('../../../utils/scaleCatalog')

Page({
  data: {
    // 测评结果数据
    scaleId: '',
    scaleTitle: '',
    totalScore: 0,
    minScore: 0,
    maxScore: 0,
    level: '',
    levelColor: '#4ECDC4',
    levelText: { icon: '😊' },
    description: '',
    suggestion: '',
    answers: [],
    versionText: '',
    showAnswers: false,

    // 计算后的数据
    scorePercent: 0,
    riskLevel: 1, // 1-5表示风险等级
    statusText: '',
    statusColor: '',

    // 时间戳
    testTime: ''
  },

  onLoad: function (options) {
    const result = getAssessment(options.assessmentId)
    if (!result) {
      wx.showModal({
        title: '记录不可用',
        content: '请返回测评记录重新选择。',
        showCancel: false,
        success: () => wx.redirectTo({ url: '/pages/test/history/history' })
      })
      return
    }
    const version = catalog.scaleVersions.find((item) => item.id === result.scaleVersionId)
    const savedAnswers = getAssessmentAnswers(result.id)
    const answers = (version?.questions || []).map((question, index) => {
      const answer = savedAnswers.find((item) => item.questionId === question.id)
      const option = question.options.find((item) => item.id === answer?.optionId)
      return {
        id: question.id,
        number: index + 1,
        text: question.text,
        answer: option?.label || '暂无答案'
      }
    })
    this.setData({
      answers,
      versionText: version ? `V${version.versionNumber}` : '历史版本',
      scaleId: result.scaleId,
      scaleTitle: result.scaleTitle,
      totalScore: result.score,
      minScore: result.minScore,
      maxScore: result.maxScore,
      level: result.resultLabel,
      statusText: result.resultLabel,
      levelColor: '#4ECDC4',
      levelText: { icon: '📋' },
      description: result.interpretation,
      suggestion: result.suggestion,
      scorePercent: Math.round(
        (100 * (result.score - result.minScore)) / (result.maxScore - result.minScore || 1)
      ),
      testTime: new Date(result.submittedAt).toLocaleString('zh-CN')
    })
    wx.setNavigationBarTitle({ title: '测评报告' })
  },

  toggleAnswers() {
    this.setData({ showAnswers: !this.data.showAnswers })
  },

  // 返回首页
  goHome: function () {
    wx.redirectTo({
      url: '/pages/test/home/home'
    })
  },

  // 重新测试
  retest: function () {
    const scaleId = this.data.scaleId
    const scaleTitle = this.data.scaleTitle

    wx.redirectTo({
      url: `/pages/test/test-try/test-try?scaleId=${scaleId}&title=${encodeURIComponent(scaleTitle)}`
    })
  },

  // 查看历史
  goHistory: function () {
    wx.navigateTo({
      url: '/pages/test/history/history'
    })
  },

  // 分享结果
  onShareAppMessage: function () {
    return {
      title: '心理测评',
      path: `/pages/test/home/home`
    }
  }
})
