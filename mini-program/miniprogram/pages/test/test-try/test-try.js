// pages/test/test-try/test-try.js
const { getScaleVersion, publishedScales, saveAssessment } = require('../../../utils/psychologyData')

Page({
  data: {
    // 页面配置
    scaleId: '',
    scaleVersionId: '',
    scaleTitle: '',
    questions: [],
    currentIndex: 0,
    answers: [],
    isSubmitting: false,
    isLoading: true,
    showConfirm: false,
    
    // 进度相关
    progressPercent: 0,
    answeredCount: 0
  },

  onLoad: function(options) {
    console.log('[测评] 页面加载，参数:', options)
    
    const scaleId = options.scaleId || 'SAS'
    const scaleTitle = options.title ? decodeURIComponent(options.title) : '心理测评'
    
    this.setData({
      scaleId: scaleId,
      scaleTitle: scaleTitle
    })
    
    // 设置导航栏标题
    wx.setNavigationBarTitle({
      title: scaleTitle
    })
    
    // 加载题目
    this.loadQuestions(scaleId)
  },

  // 加载题目
  loadQuestions: function(scaleId) {
    const scale = publishedScales().find(item => item.id === scaleId)
    const version = getScaleVersion(scaleId)
    if (!scale || !version) {
      this.setData({ isLoading: false, questions: [] })
      wx.showModal({ title: '量表暂不可用', content: '请选择已发布的其他量表。', showCancel: false, success: () => wx.navigateBack() })
      return
    }
    this.assessmentId = `assessment_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    this.setData({ scaleTitle: scale.title, scaleVersionId: version.id, questions: version.questions, isLoading: false })
    wx.setNavigationBarTitle({ title: scale.title })
    this.initAnswers()
  },

  // 初始化答案数组
  initAnswers: function() {
    const questions = this.data.questions
    const answers = questions.map(q => ({
      questionId: q.id,
      selectedIndex: -1
    }))
    
    this.setData({
      answers: answers,
      progressPercent: 0,
      answeredCount: 0
    })
  },

  // 选择选项
  selectOption: function(e) {
    const optionIndex = e.currentTarget.dataset.index
    const questionIndex = this.data.currentIndex
    const questions = this.data.questions
    const answers = this.data.answers
    
    // 更新答案
    answers[questionIndex] = {
      questionId: questions[questionIndex].id,
      selectedIndex: optionIndex
    }
    
    // 更新已回答数量
    const answeredCount = answers.filter(a => a.selectedIndex >= 0).length
    const progressPercent = Math.round((answeredCount / questions.length) * 100)
    
    this.setData({
      answers: answers,
      answeredCount: answeredCount,
      progressPercent: progressPercent
    })
    
  },

  // 上一题
  prevQuestion: function() {
    if (this.data.currentIndex > 0) {
      this.setData({
        currentIndex: this.data.currentIndex - 1
      })
    }
  },

  // 下一题
  nextQuestion: function() {
    const currentIndex = this.data.currentIndex
    const answers = this.data.answers
    
    // 检查当前题是否已答
    if (answers[currentIndex].selectedIndex < 0) {
      wx.showToast({
        icon: 'none',
        title: '请先选择答案'
      })
      return
    }
    
    if (currentIndex < this.data.questions.length - 1) {
      this.setData({
        currentIndex: currentIndex + 1
      })
    } else {
      // 最后一题，显示确认提交
      this.setData({
        showConfirm: true
      })
    }
  },

  // 隐藏确认弹窗
  hideConfirm: function() {
    this.setData({
      showConfirm: false
    })
  },

  // 提交测评
  submitTest: function() {
    if (this.data.isSubmitting) return
    if (!this.data.questions.length || this.data.answers.some(answer => answer.selectedIndex < 0)) {
      wx.showToast({ title: '请完成全部题目', icon: 'none' })
      return
    }
    this.setData({ isSubmitting: true, showConfirm: false })
    try {
      const answers = this.data.answers.map((answer, index) => ({
        questionId: answer.questionId,
        optionId: this.data.questions[index].options[answer.selectedIndex].id
      }))
      const result = saveAssessment({
        id: this.assessmentId,
        scaleId: this.data.scaleId,
        scaleVersionId: this.data.scaleVersionId,
        answers
      })
      wx.redirectTo({ url: `/pages/test/conclusion/conclusion?assessmentId=${encodeURIComponent(result.id)}` })
    } catch (error) {
      this.setData({ isSubmitting: false })
      wx.showToast({ title: error.message || '保存失败，请重试', icon: 'none' })
    }
  },

  // 确认退出
  confirmExit: function() {
    wx.showModal({
      title: '确认退出',
      content: '测评尚未完成，确定要退出吗？退出后进度将不会保存。',
      confirmText: '退出',
      cancelText: '继续测评',
      success: function(res) {
        if (res.confirm) {
          wx.navigateBack()
        }
      }
    })
  }
})
