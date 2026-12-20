const { listMoodReports, getMoodReport, saveMoodReport } = require('../../../utils/psychologyData')
const { businessDate } = require('../../../utils/assessmentContract')
const { MOOD_OPTIONS } = require('../../../utils/treeHoleOptions')

const STRESS_OPTIONS = [1, 2, 3, 4, 5]

const SLEEP_OPTIONS = [
  { value: 'good', label: '睡得不错' },
  { value: 'normal', label: '一般' },
  { value: 'poor', label: '睡得不好' }
]

function formatDate(date = new Date()) {
  const y = date.getFullYear()
  const m = `${date.getMonth() + 1}`.padStart(2, '0')
  const d = `${date.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatTime(ts) {
  if (!ts) return '时间未知'
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return '时间未知'
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  const hour = `${date.getHours()}`.padStart(2, '0')
  const minute = `${date.getMinutes()}`.padStart(2, '0')
  return `${month}-${day} ${hour}:${minute}`
}

function normalizeRecord(row, index = 0) {
  const createdAt = row.updatedAt || row.createdAt || row.create_time || row.timestamp || Date.now()
  return {
    _id: row.id || row._id || `local-${createdAt}-${index}`,
    reportDate: row.reportDate || formatDate(new Date(createdAt)),
    mood: row.mood || '',
    moodLabel: row.moodLabel || '',
    moodEmoji: row.moodEmoji || '',
    stressLevel: Number(row.stressLevel) || 0,
    sleepStatus: row.sleepStatus || '',
    sleepLabel: row.sleepLabel || '',
    note: row.note || '',
    createdAt,
    status: row.status,
    version: row.version,
    timeText: formatTime(createdAt)
  }
}

Page({
  data: {
    today: formatDate(),
    moodOptions: MOOD_OPTIONS,
    stressOptions: STRESS_OPTIONS,
    sleepOptions: SLEEP_OPTIONS,
    selectedMood: '',
    selectedStressLevel: 0,
    selectedSleepStatus: '',
    note: '',
    noteLength: 0,
    records: [],
    latestRecord: null,
    todaySubmitted: false,
    version: null,
    loading: true,
    isSubmitting: false,
    sourceText: '已同步'
  },

  onLoad() {
    this.loadReports()
  },

  onShow() {
    this.loadReports()
  },

  chooseMood(e) {
    const value = e.currentTarget.dataset.value || ''
    this.setData({ selectedMood: value })
  },

  chooseStress(e) {
    const value = Number(e.currentTarget.dataset.value) || 0
    this.setData({ selectedStressLevel: value })
  },

  chooseSleep(e) {
    const value = e.currentTarget.dataset.value || ''
    this.setData({ selectedSleepStatus: value })
  },

  onNoteInput(e) {
    const value = String(e.detail.value || '').slice(0, 120)
    this.setData({
      note: value,
      noteLength: value.length
    })
  },

  async loadReports() {
    const today = businessDate(new Date())
    try {
      const [list, current] = await Promise.all([listMoodReports(), getMoodReport(today)])
      const records = list.map(normalizeRecord)
      const todayRecord = current ? normalizeRecord(current) : null
      this.setData({ today, records: records.slice(0, 10), latestRecord: records[0] || null,
        todaySubmitted: todayRecord?.status === 'COMPLETE', version: todayRecord?.version || null,
        loading: false, sourceText: '已同步' })
      if (todayRecord) this.fillForm(todayRecord)
      else this.resetForm()
    } catch (error) {
      this.setData({ loading: false })
      wx.showToast({ title: error.message, icon: 'none' })
    }
  },

  fillForm(record) {
    this.setData({
      selectedMood: record.mood || '',
      selectedStressLevel: record.stressLevel || 0,
      selectedSleepStatus: record.sleepStatus || '',
      note: record.note || '',
      noteLength: (record.note || '').length
    })
  },

  resetForm() {
    this.setData({
      selectedMood: '',
      selectedStressLevel: 0,
      selectedSleepStatus: '',
      note: '',
      noteLength: 0
    })
  },

  async submitReport() {
    if (this.data.isSubmitting) return
    if (!this.data.selectedMood) {
      wx.showToast({ title: '请选择今日情绪', icon: 'none' })
      return
    }
    if (!this.data.selectedStressLevel) {
      wx.showToast({ title: '请选择压力等级', icon: 'none' })
      return
    }
    if (!this.data.selectedSleepStatus) {
      wx.showToast({ title: '请选择睡眠状态', icon: 'none' })
      return
    }

    const mood = MOOD_OPTIONS.find((item) => item.value === this.data.selectedMood) || {}
    const sleep = SLEEP_OPTIONS.find((item) => item.value === this.data.selectedSleepStatus) || {}
    const payload = {
      reportDate: this.data.today,
      mood: this.data.selectedMood,
      moodLabel: mood.label || '',
      moodEmoji: mood.emoji || '',
      stressLevel: this.data.selectedStressLevel,
      sleepStatus: this.data.selectedSleepStatus,
      sleepLabel: sleep.label || '',
      note: this.data.note.trim(),
      version: this.data.version
    }

    this.setData({ isSubmitting: true })
    wx.showLoading({ title: '提交中', mask: true })

    try {
      const updated = this.data.todaySubmitted
      await saveMoodReport(payload)
      await this.loadReports()
      wx.showToast({ title: updated ? '已更新今日填报' : '填报成功', icon: 'success' })
    } catch (error) {
      wx.showToast({ title: error.message || '保存失败', icon: 'none' })
    } finally {
      wx.hideLoading()
      this.setData({ isSubmitting: false })
    }
  }
})
