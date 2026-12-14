// pages/test/home/home.js
const app = getApp()
const db = require('../../../utils/localData')

// 模拟量表数据（当本地数据无数据时使用）
const MOCK_SCALES = [
  {
    _id: 'scale_sas',
    scaleId: 'SAS',
    title: '焦虑自评量表（SAS）',
    description: '用于评估焦虑状态的标准化工具，帮助您了解当前的焦虑水平',
    category: '情绪',
    totalQuestions: 20,
    timeEstimate: '3-5分钟',
    icon: '😰',
    color: '#FF6B6B'
  },
  {
    _id: 'scale_pdq9',
    scaleId: 'PHQ-9',
    title: '抑郁自评量表（PHQ-9）',
    description: '国际通用的抑郁筛查量表，快速评估您的抑郁程度',
    category: '情绪',
    totalQuestions: 9,
    timeEstimate: '2-3分钟',
    icon: '😢',
    color: '#4ECDC4'
  },
  {
    _id: 'scale_gad7',
    scaleId: 'GAD-7',
    title: '广泛性焦虑量表（GAD-7）',
    description: '专门评估广泛性焦虑障碍的筛查工具',
    category: '焦虑',
    totalQuestions: 7,
    timeEstimate: '2分钟',
    icon: '😨',
    color: '#FFE66D'
  },
  {
    _id: 'scale_sds',
    scaleId: 'SDS',
    title: '抑郁自评量表（SDS）',
    description: '评估抑郁情绪的严重程度和症状分布',
    category: '情绪',
    totalQuestions: 20,
    timeEstimate: '3-5分钟',
    icon: '🌧️',
    color: '#95E1D3'
  },
  {
    _id: 'scale_ups',
    scaleId: 'UPS',
    title: '压力知觉量表（PSS）',
    description: '评估您近期感受到的压力水平',
    category: '压力',
    totalQuestions: 10,
    timeEstimate: '2-3分钟',
    icon: '⚡',
    color: '#DDA0DD'
  },
  {
    _id: 'scale_sleep',
    scaleId: 'PSQI',
    title: '睡眠质量指数量表（PSQI）',
    description: '评估睡眠质量、入睡时间、睡眠效率等多个维度',
    category: '睡眠',
    totalQuestions: 18,
    timeEstimate: '3-5分钟',
    icon: '🌙',
    color: '#6C5CE7'
  },
  {
    _id: 'scale_scl90',
    scaleId: 'SCL-90',
    title: '症状自评量表（SCL-90）',
    description: '全面的心理健康评估工具，涵盖多个心理症状维度',
    category: '综合',
    totalQuestions: 90,
    timeEstimate: '15-20分钟',
    icon: '🧠',
    color: '#A8E6CF'
  },
  {
    _id: 'scale_social',
    scaleId: 'SIS',
    title: '社交焦虑量表（LSAS）',
    description: '评估社交场合中的焦虑和回避程度',
    category: '人际',
    totalQuestions: 24,
    timeEstimate: '5-8分钟',
    icon: '👥',
    color: '#74B9FF'
  }
]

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
    const that = this
    
    // 先尝试从本地数据加载
    db.collection('scales').where({
      status: 1
    }).get({
      success: function(res) {
        console.log('[量表列表] 本地数据查询成功:', res.data)
        
        if (res.data && res.data.length > 0) {
          that.setData({
            scales: res.data,
            filteredScales: res.data,
            isLoading: false
          })
        } else {
          // 使用模拟数据
          console.log('[量表列表] 本地数据无数据，使用模拟数据')
          that.setData({
            scales: MOCK_SCALES,
            filteredScales: MOCK_SCALES,
            isLoading: false
          })
        }
        
        that.updateRecommend()
        wx.hideLoading()
      },
      fail: function(err) {
        console.error('[量表列表] 本地数据查询失败:', err)
        // 使用模拟数据
        that.setData({
          scales: MOCK_SCALES,
          filteredScales: MOCK_SCALES,
          isLoading: false
        })
        that.updateRecommend()
        wx.hideLoading()
      }
    })
  },

  // 加载心理趋势数据
  loadTrendData: function() {
    // 从本地存储获取历史测评数据
    try {
      const trendStr = wx.getStorageSync('psychology_trend') || '[]'
      const trendData = JSON.parse(trendStr)
      
      if (trendData.length > 0) {
        this.setData({
          trendData: trendData.slice(-7),
          hasTrendData: true
        })
      } else {
        this.setData({
          trendData: this.generateMockTrend(),
          hasTrendData: false
        })
      }
    } catch(e) {
      this.setData({
        trendData: this.generateMockTrend(),
        hasTrendData: false
      })
    }
  },

  // 生成模拟趋势数据
  generateMockTrend: function() {
    const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
    return days.map(day => ({
      label: day,
      value: Math.floor(Math.random() * 30) + 50 // 50-80之间的随机值
    }))
  },

  // 更新AI推荐
  updateRecommend: function() {
    const problemLabel = this.data.problemOptions[this.data.problemIndex]
    const scales = this.data.filteredScales.length > 0 ? this.data.filteredScales : MOCK_SCALES
    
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
