const { listEmotionRecords, listAssessments } = require('../../../utils/psychologyData')
const { businessDate, summarizeEmotionDay } = require('../../../utils/assessmentContract')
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

  updateView() {
    const all = listEmotionRecords()
    const records =
      this.data.source === 'all' ? all : all.filter((item) => item.source === this.data.source)
    const dates = Array.from({ length: this.data.days }, (_, index) =>
      dateAt(index - this.data.days + 1)
    )
    const selected = records.filter((item) => dates.includes(businessDate(item.recordedAt)))
    const daily = dates.map((date) => summarizeEmotionDay(date, selected))
    const max = Math.max(1, ...daily.map((item) => item.recordCount))
    const chartDays = daily.map((item) => ({
      dayKey: item.date,
      label: item.date.slice(5),
      count: item.recordCount,
      selected: item.date === this.data.selectedDay,
      segments: sources
        .filter((source) => item.sourceCounts[source])
        .map((source) => ({
          source,
          color: SOURCE_COLORS[source],
          height: (item.sourceCounts[source] / max) * 100
        }))
    }))
    const labelCounts = new Map()
    for (const item of selected)
      if (item.label) labelCounts.set(item.label, (labelCounts.get(item.label) || 0) + 1)
    const total = [...labelCounts.values()].reduce((sum, value) => sum + value, 0)
    const distribution = [...labelCounts]
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({
        label,
        count,
        color: emotionColor(label),
        percent: Math.round((count / total) * 100)
      }))
    const first = new Date(`${this.data.month}-01T00:00:00Z`)
    const padding = (first.getUTCDay() + 6) % 7
    const length = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)
    ).getUTCDate()
    const calendarDays = Array.from(
      { length: Math.ceil((padding + length) / 7) * 7 },
      (_, index) => {
        const date = new Date(first.getTime() + (index - padding) * 86400000)
        const dayKey = date.toISOString().slice(0, 10)
        const dayRecords = records.filter((item) => businessDate(item.recordedAt) === dayKey)
        const colors = [
          ...new Set(
            dayRecords.map((item) =>
              item.label ? emotionColor(item.label) : SOURCE_COLORS[item.source]
            )
          )
        ].slice(0, 4)
        return {
          dayKey,
          day: date.getUTCDate(),
          current: dayKey.slice(0, 7) === this.data.month,
          colors,
          selected: dayKey === this.data.selectedDay,
          future: dayKey > dateAt()
        }
      }
    )
    const selectedRecords = records
      .filter((item) => businessDate(item.recordedAt) === this.data.selectedDay)
      .map((item) => ({
        ...item,
        title: item.label || SOURCE_LABELS[item.source],
        sourceText: SOURCE_LABELS[item.source],
        color: SOURCE_COLORS[item.source],
        icon: SOURCE_ICONS[item.source],
        detail: item.summary,
        time: new Date(Date.parse(item.recordedAt) + 8 * 3600000).toISOString().slice(11, 16)
      }))
    const ids = new Set(
      selected.filter((item) => item.source === 'ASSESSMENT').map((item) => item.sourceRecordId)
    )
    const assessments = listAssessments().filter((item) => ids.has(item.id))
    const versions = versionOptions(assessments)
    const previousId = this.data.versions[this.data.versionIndex]?.id
    const versionIndex = Math.max(
      0,
      versions.findIndex((item) => item.id === previousId)
    )
    const trend = measurementTrend(assessments, versions[versionIndex]?.id)
    this.setData({
      chartDays,
      chartMax: max,
      calendarDays,
      selectedRecords,
      distribution,
      recordCount: selected.length,
      observedDays: daily.filter((item) => item.recordCount).length,
      assessmentCount: assessments.length,
      leadingEmotion: distribution[0]?.label || '暂无',
      selectedDayText: this.data.selectedDay.slice(5).replace('-', '月') + '日',
      versions,
      versionIndex,
      trend,
      todayMonth: dateAt().slice(0, 7)
    })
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
