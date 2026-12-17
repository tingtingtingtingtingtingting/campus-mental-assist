// pages/test/home/home.js
const app = getApp()
const { publishedScales, listAssessments } = require('../../../utils/psychologyData')
const { comparableAssessments, businessDate } = require('../../../utils/assessmentContract')

function scaleCards() {
  return publishedScales().map(scale => ({
    ...scale,
    _id: scale.id,
    scaleId: scale.id,
    totalQuestions: scale.questionCount
  }))
}

Page({
  data: {
    StatusBar: app.globalData.StatusBar,
    CustomBar: app.globalData.CustomBar,
    
    // 页面状态
    isLoading: true,
    scales: [],
    filteredScales: [],
    
    // 筛选状态
    ageOptions: ['不限', '儿童', '青少年', '成年', '中老年'],
    problemOptions: ['不限', '焦虑', '抑郁', '压力', '睡眠', '人际', '综合'],
    categoryOptions: ['全部', '情绪', '焦虑', '压力', '睡眠', '人际', '综合'],
    
    ageIndex: 0,
    problemIndex: 0,
    categoryIndex: 0,
    
    // AI推荐
    recommendTitle: '',
    recommendScale: null,
    showRecommend: true,
    
    // 心理趋势数据
    trendData: [],
    hasTrendData: false,
    
    // 搜索
    searchKeyword: '',
    showSearch: false
  },

  onLoad: function(options) {
    wx.showLoading({
      title: '加载中...',
      mask: true
    })
    
    // 加载偏好设置
    this.loadPreferences()
    
    // 加载量表数据
    this.loadScales()
    
    // 获取心理趋势数据
    this.loadTrendData()
  },

  onShow: function() {
    this.loadPreferences()
    this.loadTrendData()
    this.updateRecommend()
  },

  // 加载偏好设置
  loadPreferences: function() {
    try {
      const ageIndex = Number(wx.getStorageSync('pref_age_idx') || 0)
      const problemIndex = Number(wx.getStorageSync('pref_problem_idx') || 0)
      this.setData({
        ageIndex: isNaN(ageIndex) ? 0 : ageIndex,
        problemIndex: isNaN(problemIndex) ? 0 : problemIndex
      })
    } catch(e) {
      console.error('加载偏好设置失败:', e)
    }
  },

  // 加载量表数据
  loadScales: function() {
    const scales = scaleCards()
    this.setData({ scales, filteredScales: scales, isLoading: false })
    this.updateRecommend()
    wx.hideLoading()
  },

  // 同量表、同版本的最近测评，直接从统一结果计算。
  loadTrendData: function() {
    const assessments = listAssessments()
    const latest = assessments[0]
    const trend = comparableAssessments(assessments, latest).slice(-7)
    this.setData({
      trendData: trend.map(item => ({
        label: businessDate(item.submittedAt).slice(5),
        value: Math.round(100 * (item.score - item.minScore) / (item.maxScore - item.minScore || 1))
      })),
      trendScale: latest?.scaleTitle || '',
      hasTrendData: trend.length > 0
    })
  },

  // 更新AI推荐
  updateRecommend: function() {
    const problemLabel = this.data.problemOptions[this.data.problemIndex]
    const scales = this.data.filteredScales.length > 0 ? this.data.filteredScales : scaleCards()
    
    const recommendMap = {
      '焦虑': scales.find(s => s.title.includes('焦虑')),
      '抑郁': scales.find(s => s.title.includes('抑郁')),
      '压力': scales.find(s => s.title.includes('压力')),
      '睡眠': scales.find(s => s.title.includes('睡眠')),
      '人际': scales.find(s => s.title.includes('社交')),
    }
    
    const recommendScale = recommendMap[problemLabel] || scales[0]
    
    this.setData({
      recommendTitle: recommendScale?.title || '',
      recommendScale: recommendScale
    })
  },

  // 筛选量表
  filterScales: function() {
    const { scales, categoryIndex, categoryOptions, searchKeyword } = this.data
    
    let filtered = scales
    
    // 按分类筛选
    if (categoryIndex > 0) {
      const category = categoryOptions[categoryIndex]
      filtered = filtered.filter(s => s.category === category)
    }
    
    // 按关键词搜索
    if (searchKeyword) {
      const keyword = searchKeyword.toLowerCase()
      filtered = filtered.filter(s => 
        s.title.toLowerCase().includes(keyword) ||
        s.description.toLowerCase().includes(keyword)
      )
    }
    
    this.setData({ filteredScales: filtered })
  },

  // 年龄筛选变化
  onAgeChange: function(e) {
    const ageIndex = Number(e.detail.value)
    this.setData({ ageIndex })
    try {
      wx.setStorageSync('pref_age_idx', ageIndex)
    } catch(err) {}
    this.updateRecommend()
  },

  // 问题类型筛选变化
  onProblemChange: function(e) {
    const problemIndex = Number(e.detail.value)
    this.setData({ problemIndex })
    try {
      wx.setStorageSync('pref_problem_idx', problemIndex)
    } catch(err) {}
    this.updateRecommend()
  },

  // 分类筛选变化
  onCategoryChange: function(e) {
    const categoryIndex = Number(e.detail.value)
    this.setData({ categoryIndex })
    this.filterScales()
  },

  // 搜索输入
  onSearchInput: function(e) {
    const searchKeyword = e.detail.value
    this.setData({ searchKeyword })
    this.filterScales()
  },

  // 切换搜索显示
  toggleSearch: function() {
    this.setData({ showSearch: !this.data.showSearch })
    if (!this.data.showSearch) {
      this.setData({ searchKeyword: '' })
      this.filterScales()
    }
  },

  // 前往推荐量表
  goToRecommend: function() {
    const scale = this.data.recommendScale
    if (scale) {
      this.navigateToTest(scale)
    }
  },

  // 前往测评
  navigateToTest: function(scale) {
    wx.navigateTo({
      url: `/pages/test/test-try/test-try?scaleId=${scale.scaleId}&title=${encodeURIComponent(scale.title)}`
    })
  },

  // 点击量表卡片
  onScaleTap: function(e) {
    const scale = e.currentTarget.dataset.scale
    this.navigateToTest(scale)
  },

  // 查看历史记录
  goToHistory: function() {
    wx.navigateTo({
      url: '/pages/test/history/history'
    })
  },

  // 刷新数据
  onRefresh: function() {
    this.setData({ isLoading: true })
    this.loadScales()
  }
})
