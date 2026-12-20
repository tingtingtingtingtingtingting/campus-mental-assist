const { listEmotionRecords, emotionTrend, emotionCalendar } = require('../../../utils/psychologyData')
const {
  SOURCE_COLORS,
  SOURCE_LABELS,
  SOURCE_ICONS,
  emotionColor,
  dateAt,
  versionOptions,
  measurementTrend
} = require('../../../utils/psychologyViews')

const sources = Object.keys(SOURCE_COLORS)
const tabs = [
  { id: 'all', label: '全部', color: '#269E92' },
  ...sources.map((id) => ({ id, label: SOURCE_LABELS[id], color: SOURCE_COLORS[id] }))
]

Page({
  data: {
    source: 'all',
    tabs,
    legendTabs: tabs.slice(1),
    days: 7,
    selectedDay: '',
    chartDays: [],
    calendarDays: [],
    month: '',
    recordCount: 0,
    observedDays: 0,
    assessmentCount: 0,
    leadingEmotion: '暂无',
    distribution: [],
    selectedRecords: [],
    chartMax: 1,
    versions: [],
    versionIndex: 0,
    trend: [],
    selectedDayText: ''
  },

  onLoad() {
    const today = dateAt()
    this.setData({ selectedDay: today, month: today.slice(0, 7) })
  },

  onShow() {
    this.updateView()
  },

  setDays(e) {
    this.setData({ days: Number(e.currentTarget.dataset.days) }, () => this.updateView())
  },

  setSource(e) {
    this.setData({ source: e.currentTarget.dataset.source }, () => this.updateView())
  },

  selectDay(e) {
    const day = e.currentTarget.dataset.day
    if (day > dateAt()) return
    this.setData({ selectedDay: day, month: day.slice(0, 7) }, () => this.updateView())
  },

  moveMonth(e) {
    const date = new Date(`${this.data.month}-01T00:00:00Z`)
    date.setUTCMonth(date.getUTCMonth() + Number(e.currentTarget.dataset.step))
    const month = date.toISOString().slice(0, 7)
    if (month <= dateAt().slice(0, 7)) this.setData({ month }, () => this.updateView())
  },

  changeVersion(e) {
    this.setData({ versionIndex: Number(e.detail.value) }, () => this.updateView())
  },

  async updateView() {
    const sequence = (this.sequence || 0) + 1
    this.sequence = sequence
    const { source, days, month, selectedDay } = this.data
    const filter = source === 'all' ? {} : { source }
    try {
      const [summary, calendar, selectedRecords] = await Promise.all([
        emotionTrend({ from: dateAt(1 - days), to: dateAt(), ...filter }),
        emotionCalendar({ month, ...filter }),
        listEmotionRecords({ from: selectedDay, to: selectedDay, ...filter })
      ])
      if (sequence !== this.sequence) return
      const max = Math.max(1, ...summary.days.map(item => item.recordCount))
      const chartDays = summary.days.map(item => ({
        dayKey: item.date, label: item.date.slice(5), count: item.recordCount, selected: item.date === selectedDay,
        segments: sources.filter(key => item.sourceCounts[key]).map(key => ({
          source: key, color: SOURCE_COLORS[key], height: item.sourceCounts[key] / max * 100
        }))
      }))
      const labels = Object.entries(summary.labelCounts).sort((a, b) => b[1] - a[1])
      const total = labels.reduce((sum, [, value]) => sum + value, 0)
      const distribution = labels.map(([label, count]) => ({
        label, count, color: emotionColor(label), percent: total ? Math.round(count / total * 100) : 0
      }))
      const calendarDays = calendar.days.map(item => ({
        dayKey: item.date, day: Number(item.date.slice(8)), current: item.date.slice(0, 7) === month,
        colors: (Object.keys(item.labelCounts).length
          ? Object.keys(item.labelCounts).map(emotionColor) : Object.keys(item.sourceCounts).map(key => SOURCE_COLORS[key])).slice(0, 4),
        selected: item.date === selectedDay, future: item.date > dateAt()
      }))
      const records = selectedRecords.map(item => ({
        ...item, title: item.label || SOURCE_LABELS[item.source], sourceText: SOURCE_LABELS[item.source],
        color: SOURCE_COLORS[item.source], icon: SOURCE_ICONS[item.source], detail: item.summary,
        time: new Date(Date.parse(item.recordedAt) + 8 * 3600000).toISOString().slice(11, 16)
      }))
      const assessments = summary.measurements.flatMap(group => group.records.map(record => ({
        ...record, scaleId: group.scaleId, scaleVersionId: group.scaleVersionId, scaleTitle: group.scaleTitle,
        minScore: group.minScore, maxScore: group.maxScore, versionNumber: group.versionNumber
      })))
      const versions = versionOptions(assessments)
      const previousId = this.data.versions[this.data.versionIndex]?.id
      const versionIndex = Math.max(0, versions.findIndex(item => item.id === previousId))
      this.setData({ chartDays, chartMax: max, calendarDays, selectedRecords: records, distribution,
        recordCount: summary.recordCount, observedDays: summary.observedDays, assessmentCount: summary.assessmentCount,
        leadingEmotion: summary.mainLabel || '暂无', selectedDayText: selectedDay.slice(5).replace('-', '月') + '日',
        versions, versionIndex, trend: measurementTrend(assessments, versions[versionIndex]?.id),
        todayMonth: dateAt().slice(0, 7) })
    } catch (error) {
      if (sequence === this.sequence) wx.showToast({ title: error.message, icon: 'none' })
    }
  },

  openRecord(e) {
    const record = this.data.selectedRecords.find((item) => item.id === e.currentTarget.dataset.id)
    if (record?.source === 'ASSESSMENT')
      wx.navigateTo({
        url: `/pages/test/conclusion/conclusion?assessmentId=${encodeURIComponent(record.sourceRecordId)}`
      })
  },

  openAssessment(e) {
    wx.navigateTo({
      url: `/pages/test/conclusion/conclusion?assessmentId=${encodeURIComponent(e.currentTarget.dataset.id)}`
    })
  },

  goHistory() {
    wx.navigateTo({ url: '/pages/test/history/history' })
  },
  goChat() {
    wx.switchTab({ url: '/pages/ai-consult/home/home' })
  }
})
