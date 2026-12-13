// pages/ai-consult/home/home.js
const app = getApp()
const SUMMARY_KEY = 'demo_ai_consult_summary'

// 静态交互样例；后续由多模态模型返回逐句标签与会话摘要。
function demoEmotion(content) {
  if (/考试|焦虑|紧张|压力|担心/.test(content)) return { label: '紧张', tone: 'tense' }
  if (/难过|低落|孤独|伤心|哭/.test(content)) return { label: '低落', tone: 'low' }
  if (/开心|轻松|高兴|放松/.test(content)) return { label: '轻松', tone: 'calm' }
  return { label: '待进一步了解', tone: 'neutral' }
}

Page({
  data: {
    messages: [],
    inputValue: '',
    isLoading: false,
    isTyping: false,
    userInfo: null,
    scrollTop: 0,
    scrollIntoView: '',
    inputMode: 'text',
    sessionSummary: null,
    quickQuestions: {
      stress: {
        title: '💼 压力管理',
        questions: [
          '我最近压力很大，该怎么办？',
          '如何有效缓解学习压力？',
          '工作压力太大，感觉喘不过气',
          '考试前很紧张，怎么放松？'
        ]
      },
      emotion: {
        title: '😊 情绪调节',
        questions: [
          '如何缓解焦虑情绪？',
          '心情低落时怎么调整？',
          '总是容易烦躁怎么办？',
          '如何保持积极心态？'
        ]
      },
      sleep: {
        title: '😴 睡眠问题',
        questions: [
          '失眠睡不着怎么办？',
          '如何改善睡眠质量？',
          '熬夜后怎么调整作息？',
          '睡前总是胡思乱想'
        ]
      },
      relationship: {
        title: '👥 人际关系',
        questions: [
          '如何处理人际关系问题？',
          '和同学/同事相处不好',
          '感觉自己很孤独',
          '不知道怎么表达自己'
        ]
      }
    },
    activeCategory: 'stress'
  },

  onLoad: function() {
    wx.removeStorageSync(SUMMARY_KEY)
    this.setData({
      userInfo: app.globalData.userInfo || null,
      messages: [
        {
          type: 'ai',
          content:
            '您好，我是AI 疏导助手，可陪您聊聊压力、情绪与睡眠等话题。说明：我的回复不能替代心理咨询或医疗服务；若你正面临危机，请立即联系身边可信的人或拨打心理援助热线。',
          timestamp: Date.now()
        }
      ]
    })
  },

  goConsult: function () {
    wx.navigateTo({ url: '/pages/consult/consult' })
  },

  useVoiceSample: function () {
    this.setData({
      inputValue: '最近考试和作业都挤在一起，我有点紧张，也睡不好。',
      inputMode: 'voice'
    })
    wx.showToast({ title: '已载入语音演示文本', icon: 'none' })
  },

  onInputChange: function(e) {
    this.setData({ inputValue: e.detail.value, inputMode: 'text' })
  },

  sendMessage: function() {
    const content = this.data.inputValue.trim()
    if (!content || this.data.isLoading) {
      return
    }

    const userMessage = {
      type: 'user',
      content,
      emotion: demoEmotion(content),
      modality: this.data.inputMode,
      timestamp: Date.now()
    }

    const nextMessages = [...this.data.messages, userMessage]
    this.setData({
      messages: nextMessages,
      inputValue: '',
      inputMode: 'text',
      isLoading: true,
      isTyping: true
    })

    setTimeout(() => { this.scrollToBottom() }, 100)
    this.updateSessionSummary(nextMessages)
    setTimeout(() => {
      this.appendAIMessage('谢谢你愿意说出来。我们可以先梳理最让你在意的一件事，再试一个小步骤。如果你希望和老师面对面谈谈，也可以使用咨询预约。')
    }, 650)
  },

  updateSessionSummary: function (messages) {
    const userMessages = messages.filter((item) => item.type === 'user')
    const labels = userMessages.map((item) => item.emotion.label)
    const latest = userMessages[userMessages.length - 1]
    const summary = {
      title: '本次对话小结（演示）',
      text: `你提到了「${latest.content.slice(0, 28)}${latest.content.length > 28 ? '…' : ''}」。目前可见的情绪线索：${Array.from(new Set(labels)).join('、')}。可以继续聊聊，也可以考虑预约老师。`,
      count: userMessages.length,
      updatedAt: Date.now()
    }
    this.setData({ sessionSummary: summary })
    wx.setStorageSync(SUMMARY_KEY, summary)
  },

  appendAIMessage: function(content) {
    const aiMessage = {
      type: 'ai',
      content,
      timestamp: Date.now()
    }

    this.setData({
      messages: [...this.data.messages, aiMessage],
      isLoading: false,
      isTyping: false
    })

    setTimeout(() => { this.scrollToBottom() }, 100)
  },

  clearChat: function() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有对话记录吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({
            messages: [
              {
                type: 'ai',
                content:
                  '您好，我是心晴校园 AI 疏导助手。再次提醒：回复仅供自助参考，非医疗诊断。需要面对面支持请使用「咨询预约」。',
                timestamp: Date.now()
              }
            ],
            sessionSummary: null,
            inputMode: 'text'
          })
          wx.removeStorageSync(SUMMARY_KEY)
        }
      }
    })
  },

  copyMessage: function(e) {
    const content = e.currentTarget.dataset.content
    wx.setClipboardData({
      data: content,
      success: function() {
        wx.showToast({ title: '已复制到剪贴板', icon: 'success' })
      }
    })
  },

  onLongPress: function(e) {
    wx.showActionSheet({
      itemList: ['复制消息'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.copyMessage(e)
        }
      }
    })
  },

  formatTime: function(timestamp) {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now - date
    if (diff < 60000) {
      return '刚刚'
    } else if (diff < 3600000) {
      return Math.floor(diff / 60000) + '分钟前'
    } else if (diff < 86400000) {
      return Math.floor(diff / 3600000) + '小时前'
    }
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString().slice(0, 5)
  },

  scrollToBottom: function() {
    if (this.data.sessionSummary) {
      this.setData({ scrollIntoView: 'session-summary' })
      return
    }
    const query = wx.createSelectorQuery()
    query.selectAll('.message-item').boundingClientRect()
    query.exec((res) => {
      if (res[0] && res[0].length > 0) {
        const lastIndex = res[0].length - 1
        this.setData({ scrollIntoView: `msg-${lastIndex}` })
      }
    })
  },

  selectQuickQuestion: function(e) {
    const question = e.currentTarget.dataset.question
    this.setData({ inputValue: question })
    setTimeout(() => { this.sendMessage() }, 300)
  },

  switchCategory: function(e) {
    const category = e.currentTarget.dataset.category
    this.setData({ activeCategory: category })
  },

  showHelp: function () {
    wx.showModal({
      title: '使用帮助',
      content:
        '当前为静态演示：逐句情绪标签和小结由本地样例生成，语音按钮载入示例文本，尚未接入你的多模态模型。小结仅保存在本机；预约页默认不共享。AI 内容不能替代专业咨询。',
      showCancel: false,
      confirmText: '知道了'
    })
  }
})
