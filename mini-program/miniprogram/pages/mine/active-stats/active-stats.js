const db = require('../../../utils/localData')
const STORAGE_KEY = 'active_report_history'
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
  const createdAt = row.createdAt || row.create_time || row.timestamp || Date.now()
  return {
    _id: row._id || `local-${createdAt}-${index}`,
    reportDate: row.reportDate || formatDate(new Date(createdAt)),
    mood: row.mood || '',
    moodLabel: row.moodLabel || '',
    moodEmoji: row.moodEmoji || '',
    stressLevel: Number(row.stressLevel) || 0,
    sleepStatus: row.sleepStatus || '',
    sleepLabel: row.sleepLabel || '',
    note: row.note || '',
    createdAt,
    localOnly: !!row.localOnly,
    timeText: formatTime(createdAt)
  }
}

function readLocalReports() {
  try {
    const raw = JSON.parse(wx.getStorageSync(STORAGE_KEY) || '[]')
    return raw.map((row, index) => normalizeRecord(row, index))
  } catch (e) {
    console.error('[active-stats] 读取本地填报失败:', e)
    return []
  }
}

function writeLocalReports(records) {
  try {
    wx.setStorageSync(STORAGE_KEY, JSON.stringify(records.slice(0, 20)))
  } catch (e) {
    console.error('[active-stats] 保存本地填报失败:', e)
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
    loading: true,
    isSubmitting: false,
    sourceText: '本地记录'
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

  loadReports() {
    const localRecords = readLocalReports()
    this.setData({ loading: true })

    const applyRecords = (records, sourceText) => {
      const sorted = (records || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      const today = formatDate()
      const todayRecord = sorted.find((item) => item.reportDate === today) || null
      this.setData({
        today,
        records: sorted.slice(0, 10),
        latestRecord: sorted[0] || null,
        todaySubmitted: !!todayRecord,
        loading: false,
        sourceText
      })
      if (todayRecord) {
        this.fillForm(todayRecord)
      } else {
        this.resetForm()
      }
    }

    db.invoke({
      name: 'listMoodReports',
      data: { limit: 10 },
      success: (res) => {
        const result = res.result || {}
        if (result.code !== 200) {
          applyRecords(localRecords, '本地缓存')
          wx.showToast({ title: result.message || '读取失败', icon: 'none' })
          return
        }
        const rows = Array.isArray(result.data) ? result.data.map((row, index) => normalizeRecord(row, index)) : []
        if (rows.length) {
          writeLocalReports(rows)
        }
        applyRecords(rows.length ? rows : localRecords, rows.length ? '本地记录' : '本地缓存')
      },
      fail: () => {
        applyRecords(localRecords, '本地缓存')
      }
    })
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

  submitReport() {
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
      note: this.data.note.trim()
    }

    this.setData({ isSubmitting: true })
    wx.showLoading({ title: '提交中', mask: true })

    db.invoke({
      name: 'saveMoodReport',
      data: payload,
      success: (res) => {
        const result = res.result || {}
        if (result.code !== 200) {
          wx.showToast({ title: result.message || '提交失败', icon: 'none' })
          return
        }
        const record = normalizeRecord(result.data || { ...payload, createdAt: Date.now() })
        const rest = this.data.records.filter((item) => item.reportDate !== record.reportDate)
        const merged = [record, ...rest].slice(0, 10)
        writeLocalReports(merged)
        this.setData({
          records: merged,
          latestRecord: record,
          todaySubmitted: true
        })
        this.fillForm(record)
        wx.showToast({ title: result.message === 'updated' ? '已更新今日填报' : '填报成功', icon: 'success' })
      },
      fail: () => {
        const record = normalizeRecord({
          ...payload,
          createdAt: Date.now(),
          localOnly: true
        })
        const rest = this.data.records.filter((item) => item.reportDate !== record.reportDate)
        const merged = [record, ...rest].slice(0, 10)
        writeLocalReports(merged)
        this.setData({
          records: merged,
          latestRecord: record,
          todaySubmitted: true,
          sourceText: '本地缓存'
        })
        this.fillForm(record)
        wx.showToast({ title: this.data.todaySubmitted ? '已更新本地暂存' : '已暂存到本地', icon: 'none' })
      },
      complete: () => {
        wx.hideLoading()
        this.setData({ isSubmitting: false })
      }
    })
  }
})
