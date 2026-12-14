// pages/test/test-try/test-try.js
const app = getApp()
const db = require('../../../utils/localData')

// 模拟题目数据
const MOCK_QUESTIONS = {
  'SAS': [
    { id: 1, text: '我觉得比平时容易紧张和着急', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 2, text: '我无缘无故地感到害怕', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 3, text: '我容易心里烦乱或觉得惊恐', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 4, text: '我觉得我可能将要发疯', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 5, text: '我觉得一切都很好，也不会发生什么不幸', options: [
      { label: '没有或很少时间', score: 4 },
      { label: '小部分时间', score: 3 },
      { label: '相当多时间', score: 2 },
      { label: '绝大部分或全部时间', score: 1 }
    ]},
    { id: 6, text: '我手脚发抖打颤', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 7, text: '我因为头痛、头颈痛和背痛而苦恼', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 8, text: '我感觉容易衰弱和疲乏', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 9, text: '我觉得心平气和，并且容易安静坐着', options: [
      { label: '没有或很少时间', score: 4 },
      { label: '小部分时间', score: 3 },
      { label: '相当多时间', score: 2 },
      { label: '绝大部分或全部时间', score: 1 }
    ]},
    { id: 10, text: '我觉得心跳得很快', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 11, text: '我因为一阵阵头晕而苦恼', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 12, text: '我有晕倒发作，或觉得要晕倒似的', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 13, text: '我吸气呼气都感到很容易', options: [
      { label: '没有或很少时间', score: 4 },
      { label: '小部分时间', score: 3 },
      { label: '相当多时间', score: 2 },
      { label: '绝大部分或全部时间', score: 1 }
    ]},
    { id: 14, text: '我的手脚麻木和刺痛', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 15, text: '我因为胃痛和消化不良而苦恼', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 16, text: '我常常要小便', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 17, text: '我的手常常是干燥温暖的', options: [
      { label: '没有或很少时间', score: 4 },
      { label: '小部分时间', score: 3 },
      { label: '相当多时间', score: 2 },
      { label: '绝大部分或全部时间', score: 1 }
    ]},
    { id: 18, text: '我脸红发热', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]},
    { id: 19, text: '我容易入睡并且一夜睡得很好', options: [
      { label: '没有或很少时间', score: 4 },
      { label: '小部分时间', score: 3 },
      { label: '相当多时间', score: 2 },
      { label: '绝大部分或全部时间', score: 1 }
    ]},
    { id: 20, text: '我做恶梦', options: [
      { label: '没有或很少时间', score: 1 },
      { label: '小部分时间', score: 2 },
      { label: '相当多时间', score: 3 },
      { label: '绝大部分或全部时间', score: 4 }
    ]}
  ],
  'PHQ-9': [
    { id: 1, text: '做事时提不起劲或没有兴趣', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 2, text: '感到心情低落、沮丧或绝望', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 3, text: '入睡困难、睡不好或睡眠过多', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 4, text: '感觉疲倦或没有活力', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 5, text: '食欲不振或吃太多', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 6, text: '觉得自己很糟或很失败', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 7, text: '阅读或看电视时无法集中注意力', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 8, text: '动作或说话速度缓慢，或相反', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 9, text: '有不如死掉或用某种方式伤害自己的念头', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]}
  ],
  'GAD-7': [
    { id: 1, text: '感到紧张、焦虑或不安', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 2, text: '无法停止或控制担忧', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 3, text: '对各种各样的事情担忧过多', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 4, text: '很难放松下来', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 5, text: '由于不安而无法静坐', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 6, text: '变得容易烦恼或易被激怒', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]},
    { id: 7, text: '感到害怕，仿佛有什么可怕的事会发生', options: [
      { label: '完全不会', score: 0 },
      { label: '好几天', score: 1 },
      { label: '一半以上天数', score: 2 },
      { label: '几乎每天', score: 3 }
    ]}
  ]
}

// 结果解释
const RESULT_EXPLANATIONS = {
  'SAS': [
    { maxScore: 29, level: '正常', description: '您的焦虑情绪处于正常范围，无需过度担心。', suggestion: '继续保持良好的生活习惯和积极的心态。' },
    { maxScore: 39, level: '轻度焦虑', description: '您存在一定程度的焦虑情绪，建议适当放松。', suggestion: '可以尝试深呼吸、正念冥想等放松技巧，必要时寻求专业帮助。' },
    { maxScore: 49, level: '中度焦虑', description: '您的焦虑情绪较为明显，建议引起重视。', suggestion: '建议进行心理咨询或寻求专业治疗，同时保持规律作息和适度运动。' },
    { maxScore: 80, level: '重度焦虑', description: '您的焦虑情绪较为严重，需要及时关注。', suggestion: '强烈建议寻求专业心理咨询或精神科医生的帮助。' }
  ],
  'PHQ-9': [
    { maxScore: 4, level: '无抑郁', description: '您的情绪状态良好，没有明显的抑郁症状。', suggestion: '继续保持积极健康的生活方式。' },
    { maxScore: 9, level: '轻度抑郁', description: '您有轻微的抑郁情绪，建议适当调整。', suggestion: '建议多与朋友家人交流，适当增加户外活动和体育锻炼。' },
    { maxScore: 14, level: '中度抑郁', description: '您的抑郁症状较为明显，需要关注。', suggestion: '建议寻求专业心理咨询，了解更多调节情绪的方法。' },
    { maxScore: 19, level: '中重度抑郁', description: '您的抑郁症状较为严重，建议尽快寻求帮助。', suggestion: '强烈建议寻求专业心理医生的帮助，必要时可考虑药物治疗。' },
    { maxScore: 27, level: '重度抑郁', description: '您的抑郁症状非常严重，需要立即关注。', suggestion: '请立即寻求专业心理治疗或精神科医生的帮助。' }
  ],
  'GAD-7': [
    { maxScore: 4, level: '极轻焦虑', description: '您的焦虑水平很低，生活状态良好。', suggestion: '继续保持。' },
    { maxScore: 9, level: '轻度焦虑', description: '您存在轻度焦虑，但仍在正常范围内。', suggestion: '可以通过放松训练来缓解焦虑。' },
    { maxScore: 14, level: '中度焦虑', description: '您的焦虑程度较为明显。', suggestion: '建议进行心理咨询，学习焦虑管理技巧。' },
    { maxScore: 21, level: '重度焦虑', description: '您的焦虑程度较为严重。', suggestion: '强烈建议寻求专业帮助。' }
  ]
}

Page({
  data: {
    // 页面配置
    scaleId: '',
    scaleTitle: '',
    questions: [],
    currentIndex: 0,
    answers: [],
    totalScore: 0,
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
    const that = this
    
    wx.showLoading({
      title: '加载题目...',
      mask: true
    })
    
    // 尝试从本地数据加载
    db.collection('questions').where({
      scaleId: scaleId
    }).get({
      success: function(res) {
        console.log('[测评] 本地数据查询成功:', res.data)
        
        if (res.data && res.data.length > 0) {
          that.setData({
            questions: res.data[0].items,
            isLoading: false
          })
        } else {
          // 使用模拟数据
          console.log('[测评] 使用模拟题目数据')
          const mockQuestions = MOCK_QUESTIONS[scaleId] || MOCK_QUESTIONS['SAS']
          that.setData({
            questions: mockQuestions,
            isLoading: false
          })
        }
        
        that.initAnswers()
        wx.hideLoading()
      },
      fail: function(err) {
        console.error('[测评] 本地数据查询失败:', err)
        // 使用模拟数据
        const mockQuestions = MOCK_QUESTIONS[scaleId] || MOCK_QUESTIONS['SAS']
        that.setData({
          questions: mockQuestions,
          isLoading: false
        })
        that.initAnswers()
        wx.hideLoading()
      }
    })
  },

  // 初始化答案数组
  initAnswers: function() {
    const questions = this.data.questions
    const answers = questions.map((q, index) => ({
      questionId: q.id,
      selectedIndex: -1,
      score: 0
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
    
    const selectedOption = questions[questionIndex].options[optionIndex]
    
    // 更新答案
    answers[questionIndex] = {
      questionId: questions[questionIndex].id,
      selectedIndex: optionIndex,
      score: selectedOption.score
    }
    
    // 更新已回答数量
    const answeredCount = answers.filter(a => a.selectedIndex >= 0).length
    const progressPercent = Math.round((answeredCount / questions.length) * 100)
    
    this.setData({
      answers: answers,
      answeredCount: answeredCount,
      progressPercent: progressPercent
    })
    
    // 如果是最后一题且已选择，自动提交
    if (questionIndex === questions.length - 1) {
      // 可以选择自动提交或等待用户点击
    }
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
    const that = this
    
    if (this.data.isSubmitting) return
    
    this.setData({
      isSubmitting: true,
      showConfirm: false
    })
    
    wx.showLoading({
      title: '计算结果...',
      mask: true
    })
    
    // 计算总分
    const totalScore = this.data.answers.reduce((sum, answer) => sum + answer.score, 0)
    
    // 获取结果解释
    const explanations = RESULT_EXPLANATIONS[this.data.scaleId] || RESULT_EXPLANATIONS['SAS']
    const result = explanations.find(exp => totalScore <= exp.maxScore) || explanations[explanations.length - 1]
    
    // ===== 调试日志开始 =====
    console.log('[DEBUG-H1] 提交测评，准备保存记录:')
    console.log('  - scaleId:', this.data.scaleId)
    console.log('  - scaleTitle:', this.data.scaleTitle)
    console.log('  - totalScore:', totalScore)
    console.log('  - level:', result.level)
    console.log('  - maxScore:', this.data.questions.length * 4)
    // ===== 调试日志结束 =====
    
    // 保存到历史记录
    this.saveToHistory(totalScore, result.level)
    
    // 跳转到结果页
    setTimeout(() => {
      wx.hideLoading()
      
      const params = {
        scaleId: that.data.scaleId,
        scaleTitle: that.data.scaleTitle,
        totalScore: totalScore,
        maxScore: that.data.questions.length * 4,
        level: result.level,
        description: result.description,
        suggestion: result.suggestion,
        answers: JSON.stringify(that.data.answers)
      }
      
      const queryString = Object.entries(params)
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&')
      
      wx.redirectTo({
        url: `/pages/test/conclusion/conclusion?${queryString}`
      })
    }, 500)
  },

  // 保存到历史记录
  saveToHistory: function(score, level) {
    // ===== 调试日志开始 =====
    console.log('[DEBUG-H1] saveToHistory 被调用')
    // ===== 调试日志结束 =====

    const timestamp = Date.now()
    const record = {
      userid: '',
      q_name: this.data.scaleTitle,
      questionnaire_id: this.data.scaleId,
      score: score,
      level: level,
      create_time: timestamp,
      date: new Date(timestamp).toISOString().split('T')[0],
      recordKey: `local-${timestamp}`
    }

    try {
      const historyStr = wx.getStorageSync('test_history') || '[]'
      const history = JSON.parse(historyStr)

      // ===== 调试日志开始 =====
      console.log('[DEBUG-H1] 准备保存到本地存储:')
      console.log('  - record:', JSON.stringify(record))
      console.log('  - 当前本地记录数:', history.length)
      // ===== 调试日志结束 =====

      history.unshift(record)

      if (history.length > 20) {
        history.length = 20
      }

      wx.setStorageSync('test_history', JSON.stringify(history))

      // ===== 调试日志开始 =====
      console.log('[DEBUG-H1] 本地存储保存成功，当前记录数:', history.length)
      // ===== 调试日志结束 =====

      this.updateTrendData(score)

      // ===== 调试日志开始 =====
      console.log('[DEBUG-H1] 准备尝试保存到本地数据...')
      this.saveToLocalDB(record)
      // ===== 调试日志结束 =====
    } catch(e) {
      // ===== 调试日志开始 =====
      console.error('[DEBUG-H1] 保存历史记录失败:', e)
      // ===== 调试日志结束 =====
    }
  },

  // 保存到本地数据
  saveToLocalDB: function(record) {
    // ===== 调试日志开始 =====
    console.log('[DEBUG-H3] saveToLocalDB 被调用，record:', JSON.stringify(record))
    // ===== 调试日志结束 =====
    
    db.invoke({
      name: 'currentUser',
      success: function(openRes) {
        const openid = openRes.result?.openid || openRes.result?.openId || ''
        
        // ===== 调试日志开始 =====
        console.log('[DEBUG-H3] 获取到 openid:', openid)
        // ===== 调试日志结束 =====
        
        if (!openid) {
          console.error('[DEBUG-H3] openid 获取失败')
          return
        }
        
        const db = require('../../../utils/localData')
        
        // ===== 调试日志开始 =====
        const localRecord = {
          ...record,
          userid: openid
        }

        console.log('[DEBUG-H3] 准备插入本地数据，记录数据:', localRecord)
        // ===== 调试日志结束 =====

        db.collection('mytest').add({
          data: localRecord,
          success: function(res) {
            // ===== 调试日志开始 =====
            console.log('[DEBUG-H3] 本地数据插入成功，_id:', res._id)
            // ===== 调试日志结束 =====
          },
          fail: function(err) {
            // ===== 调试日志开始 =====
            console.error('[DEBUG-H3] 本地数据插入失败:', err)
            console.error('  - errCode:', err.errCode)
            console.error('  - errMsg:', err.errMsg)
            // ===== 调试日志结束 =====
          }
        })
      },
      fail: function(err) {
        // ===== 调试日志开始 =====
        console.error('[DEBUG-H3] login 本地操作调用失败:', err)
        // ===== 调试日志结束 =====
      }
    })
  },

  // 更新趋势数据
  updateTrendData: function(score) {
    try {
      const trendStr = wx.getStorageSync('psychology_trend') || '[]'
      let trend = JSON.parse(trendStr)
      
      // 添加新数据点
      trend.push({
        label: new Date().toLocaleDateString('zh-CN', { weekday: 'short' }),
        value: score,
        date: new Date().toISOString().split('T')[0]
      })
      
      // 只保留最近30天的数据
      if (trend.length > 30) {
        trend = trend.slice(-30)
      }
      
      wx.setStorageSync('psychology_trend', JSON.stringify(trend))
    } catch(e) {
      console.error('[测评] 更新趋势数据失败:', e)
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
