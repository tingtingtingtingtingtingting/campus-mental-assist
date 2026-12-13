const { listSummaries } = require('../../../utils/sessionSummaries')

function dateAt(offset) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

function keyOf(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function displayOf(date) {
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

function calendarStart() {
  const monday = dateAt(0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 21)
  return monday
}

const RECORDS = [
  { id: 'r0a', offset: -25, title: '心情平稳', source: 'checkin', sourceText: '主动填报', detail: '记录了这周的作息', level: 2 },
  { id: 'r0b', offset: -21, title: '有些期待', source: 'tree', sourceText: '树洞', detail: '分享了最近的小目标', level: 1 },
  { id: 'r0c', offset: -18, title: '有点烦躁', source: 'ai', sourceText: 'AI 对话', detail: '聊到了小组合作中的分歧', level: 3 },
  { id: 'r0d', offset: -14, title: '慢慢放松', source: 'checkin', sourceText: '主动填报', detail: '记录了运动后的感受', level: 2 },
  { id: 'r0e', offset: -11, title: '有些不安', source: 'ai', sourceText: 'AI 对话', detail: '谈到了课程任务的压力', level: 4 },
  { id: 'r0f', offset: -9, title: '渐渐平稳', source: 'tree', sourceText: '树洞', detail: '写下了和朋友谈心后的心情', level: 2 },
  { id: 'r1', offset: -6, title: '有些紧张', source: 'ai', sourceText: 'AI 对话', detail: '谈到了期末复习安排', level: 4 },
  { id: 'r2', offset: -5, title: '相对平稳', source: 'checkin', sourceText: '主动填报', detail: '记录了睡眠和压力状态', level: 2 },
  { id: 'r3', offset: -4, title: '略感疲惫', source: 'tree', sourceText: '树洞', detail: '发布了一条倾诉', level: 3 },
  { id: 'r4', offset: -2, title: '有些紧张', source: 'ai', sourceText: 'AI 对话', detail: '聊到了考试前的担忧', level: 4 },
  { id: 'r5', offset: 0, title: '逐渐放松', source: 'checkin', sourceText: '主动填报', detail: '记录了今天的感受', level: 2 }
].map(item => ({ ...item, dayKey: keyOf(dateAt(item.offset)), dateText: displayOf(dateAt(item.offset)) }))

Page({
  data: {
    source: 'all',
    chartDays: [],
    calendarDays: [],
    selectedDay: '',
    selectedDayText: '',
    selectedRecords: [],
    recordCount: RECORDS.length,
    observedDays: 5
  },

  onLoad() {
    this.setData({ selectedDay: keyOf(dateAt(0)) })
  },

  onShow() {
    this.updateView()
  },

  onReady() {
    this.chartReady = true
    this.drawChart()
  },

  setSource(e) {
    this.setData({ source: e.currentTarget.dataset.source }, () => this.updateView())
  },

  selectDay(e) {
    this.setData({ selectedDay: e.currentTarget.dataset.day }, () => this.updateView())
  },

  updateView() {
    const savedRecords = listSummaries().map(item => {
      const label = (item.labels || [])[0] || '待进一步了解'
      const level = /紧张|焦虑|压力/.test(label) ? 4 : /低落|难过/.test(label) ? 3 : /轻松|放松|开心/.test(label) ? 1 : 2
      const date = new Date(item.createdAt)
      return { id: item.id, dayKey: keyOf(date), title: label, source: 'ai', sourceText: 'AI 对话', detail: item.title, level }
    }).filter(item => item.dayKey !== 'NaN-NaN-NaN')
    const allRecords = [...savedRecords, ...RECORDS]
    const records = this.data.source === 'all' ? allRecords : allRecords.filter(item => item.source === this.data.source)
    const chartDays = Array.from({ length: 7 }, (_, index) => {
      const date = dateAt(index - 6)
      const dayKey = keyOf(date)
      const row = records.find(item => item.dayKey === dayKey)
      return { dayKey, label: `${date.getMonth() + 1}/${date.getDate()}`, hasData: !!row, level: row ? row.level : 0, selected: dayKey === this.data.selectedDay }
    })
    const calendarDays = Array.from({ length: 28 }, (_, index) => {
      const date = calendarStart()
      date.setDate(date.getDate() + index)
      const dayKey = keyOf(date)
      const row = records.find(item => item.dayKey === dayKey)
      return { dayKey, day: date.getDate(), hasData: !!row, level: row ? row.level : 0, selected: dayKey === this.data.selectedDay }
    })
    const selectedRecords = records.filter(item => item.dayKey === this.data.selectedDay)
    const selectedDate = calendarDays.find(item => item.dayKey === this.data.selectedDay)
    const selectedDayText = selectedDate ? displayOf(new Date(`${selectedDate.dayKey}T12:00:00`)) : ''
    this.setData({ chartDays, calendarDays, selectedRecords, selectedDayText, recordCount: records.length, observedDays: new Set(chartDays.filter(item => item.hasData).map(item => item.dayKey)).size }, () => this.drawChart())
  },

  drawChart() {
    if (!this.chartReady) return
    wx.createSelectorQuery().in(this).select('#emotion-canvas').boundingClientRect(rect => {
      if (!rect || !rect.width) return
      const context = wx.createCanvasContext('emotionChart', this)
      const width = rect.width
      const height = rect.height
      const left = 18
      const right = width - 18
      const top = 20
      const bottom = height - 24
      const points = this.data.chartDays.map((day, index) => ({
        x: left + ((right - left) * index) / 6,
        y: bottom - ((day.level - 1) / 4) * (bottom - top),
        hasData: day.hasData,
        level: day.level
      }))
      context.setStrokeStyle('#e9f0ee')
      context.setLineWidth(1)
      for (let index = 0; index < 3; index++) {
        const y = top + ((bottom - top) * index) / 2
        context.beginPath()
        context.moveTo(left, y)
        context.lineTo(right, y)
        context.stroke()
      }
      context.setStrokeStyle('#65aa9b')
      context.setLineWidth(3)
      for (let index = 1; index < points.length; index++) {
        if (!points[index - 1].hasData || !points[index].hasData) continue
        context.beginPath()
        context.moveTo(points[index - 1].x, points[index - 1].y)
        context.lineTo(points[index].x, points[index].y)
        context.stroke()
      }
      points.forEach(point => {
        if (!point.hasData) return
        context.beginPath()
        context.arc(point.x, point.y, 5, 0, Math.PI * 2)
        context.setFillStyle(point.level >= 4 ? '#dc9a8b' : point.level === 3 ? '#d9b47c' : '#62ae9f')
        context.fill()
        context.setStrokeStyle('#fff')
        context.setLineWidth(2)
        context.stroke()
      })
      context.draw()
    }).exec()
  },

  goChat() {
    wx.switchTab({ url: '/pages/ai-consult/home/home' })
  }
})
