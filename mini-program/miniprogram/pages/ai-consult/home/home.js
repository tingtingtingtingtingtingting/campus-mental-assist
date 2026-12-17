// pages/ai-consult/home/home.js
const app = getApp()
const { saveSummary } = require('../../../utils/sessionSummaries')
const { saveEmotionRecord } = require('../../../utils/psychologyData')

// 静态交互样例；后续由多模态模型返回逐句标签与会话摘要。
function demoEmotion(content) {
  if (/考试|焦虑|紧张|压力|担心/.test(content)) return { label: '紧张', tone: 'tense' }
  if (/难过|低落|孤独|伤心|哭/.test(content)) return { label: '低落', tone: 'low' }
  if (/开心|轻松|高兴|放松/.test(content)) return { label: '轻松', tone: 'calm' }
  return { label: '待进一步了解', tone: 'neutral' }
}

function createMessage(fields) {
  const timestamp = Date.now()
  const date = new Date(timestamp)
  const today = new Date()
  const clock = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  const timeText = date.toDateString() === today.toDateString()
    ? clock
    : `${date.getMonth() + 1}/${date.getDate()} ${clock}`
  return { ...fields, id: `message_${timestamp}_${Math.random().toString(36).slice(2, 7)}`, timestamp, timeText }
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
    sessionEnded: false,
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
    this.setData({
      userInfo: app.globalData.userInfo || null,
      messages: [
        createMessage({
          type: 'ai',
          content:
            '您好，我是AI 疏导助手，可陪您聊聊压力、情绪与睡眠等话题。说明：我的回复不能替代心理咨询或医疗服务；若你正面临危机，请立即联系身边可信的人或拨打心理援助热线。'
        })
      ]
    })
  },

  goConsult: function () {
    wx.navigateTo({ url: '/pages/consult/consult' })
  },

  useVoiceSample: function () {
    if (this.data.sessionEnded) return
    this.setData({
      inputValue: '最近考试和作业都挤在一起，我有点紧张，也睡不好。',
      inputMode: 'voice'
    })
    wx.showToast({ title: '语音内容已转成文字', icon: 'none' })
  },

  onInputChange: function(e) {
    this.setData({ inputValue: e.detail.value, inputMode: 'text' })
  },

  sendMessage: function() {
    const content = this.data.inputValue.trim()
    if (!content || this.data.isLoading || this.data.sessionEnded) {
      return
    }

    const userMessage = createMessage({
      type: 'user',
      content,
      emotion: demoEmotion(content),
      modality: this.data.inputMode
    })

    saveEmotionRecord({
      source: 'AI_CHAT',
      sourceRecordId: userMessage.id,
      recordedAt: userMessage.timestamp,
      label: userMessage.emotion.label,
      modality: 'TEXT',
      modelVersion: 'preview-keyword-v1',
      summary: '对话情绪记录'
    })
    const nextMessages = [...this.data.messages, userMessage]
    this.setData({
      messages: nextMessages,
      inputValue: '',
      inputMode: 'text',
      isLoading: true,
      isTyping: true
    })

    setTimeout(() => { this.scrollToBottom() }, 100)
    setTimeout(() => {
      this.appendAIMessage('谢谢你愿意说出来。我们可以先梳理最让你在意的一件事，再试一个小步骤。如果你希望和老师面对面谈谈，也可以使用咨询预约。')
    }, 650)
  },

  endSession: function () {
    if (this.data.isLoading || this.data.sessionEnded) return
    const userMessages = this.data.messages.filter(item => item.type === 'user')
    if (!userMessages.length) {
      wx.showToast({ title: '先聊几句再生成小结', icon: 'none' })
      return
    }
    wx.showModal({
      title: '结束本次对话？',
      content: '结束后会生成一份小结并保存到「我的小结」。你可以随时开始新的对话。',
      confirmText: '结束并保存',
      success: res => {
        if (!res.confirm) return
        const first = userMessages[0]
        const labels = Array.from(new Set(userMessages.map(item => item.emotion.label)))
        const now = Date.now()
        const date = new Date(now)
        const dateText = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
        const topics = userMessages.slice(0, 3).map(item => item.content.slice(0, 20)).join('；')
        const summary = {
          id: `session-${now}`,
          title: first.content.length > 18 ? `${first.content.slice(0, 18)}…` : first.content,
          text: `这次对话谈到了：${topics}。表达中出现的情绪线索有${labels.join('、')}。你可以继续关注自己的感受，或预约老师谈谈。`,
          count: userMessages.length,
          labels,
          createdAt: now,
          dateText
        }
        saveSummary(summary)
        this.setData({ sessionSummary: summary, sessionEnded: true, inputValue: '' })
        setTimeout(() => this.scrollToBottom(), 80)
      }
    })
  },

  startNewSession: function () {
    this.setData({
      messages: [createMessage({ type: 'ai', content: '新的对话开始了。你现在最想聊什么？' })],
      sessionSummary: null,
      sessionEnded: false,
      inputValue: '',
      inputMode: 'text',
      scrollIntoView: ''
    })
  },

  appendAIMessage: function(content) {
    const aiMessage = createMessage({
      type: 'ai',
      content
    })

    this.setData({
      messages: [...this.data.messages, aiMessage],
      isLoading: false,
      isTyping: false
    })

    setTimeout(() => { this.scrollToBottom() }, 100)
  },

  clearChat: function() {
    if (this.data.sessionEnded) {
      this.startNewSession()
      return
    }
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有对话记录吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({
            messages: [
              createMessage({
                type: 'ai',
                content:
                  '您好，我是心晴校园 AI 疏导助手。再次提醒：回复仅供自助参考，非医疗诊断。需要面对面支持请使用「咨询预约」。'
              })
            ],
            sessionSummary: null,
            inputMode: 'text',
            sessionEnded: false
          })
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
        '每条消息会显示情绪线索。结束本次对话后，小结会保存到「我的小结」。预约时由你选择要附上的小结，原始聊天记录不会自动分享。AI 内容不能替代专业咨询。',
      showCancel: false,
      confirmText: '知道了'
    })
  }
})
