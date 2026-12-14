const db = require('../../../utils/localData')
const {
  createPaginationState,
  getPaginationQuery,
  resolvePaginationState,
  mergePageItems
} = require('../../../utils/pagination')

function formatTime(ts) {
  if (!ts) return '时间未知'
  const d = new Date(typeof ts === 'number' ? ts : Date.parse(ts))
  if (Number.isNaN(d.getTime())) return '时间未知'
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  const h = `${d.getHours()}`.padStart(2, '0')
  const min = `${d.getMinutes()}`.padStart(2, '0')
  return `${y}-${m}-${day} ${h}:${min}`
}

function normalizeRecord(row, index = 0) {
  const createTime = row.create_time || row.timestamp || 0
  return {
    ...row,
    _id: row._id || row.recordKey || `local-${createTime}-${index}`,
    q_name: row.q_name || row.scaleTitle || '',
    questionnaire_id: row.questionnaire_id || row.scaleId || '',
    create_time: createTime,
    score: Number(row.score) || 0,
    timeText: formatTime(createTime)
  }
}

function readLocalHistory() {
  try {
    const raw = JSON.parse(wx.getStorageSync('test_history') || '[]')
    return raw.map((row, index) => normalizeRecord(row, index))
  } catch (e) {
    console.error('[DEBUG-H1] 读取本地测评记录失败:', e)
    return []
  }
}

Page({
  data: {
    loading: true,
    records: [],
    trend: [],
    sourceText: '本地记录',
    pagination: createPaginationState(10)
  },

  onLoad() {
    this.localRecords = readLocalHistory()
    this.loadRecords(true)
  },

  getOpenId() {
    return new Promise((resolve, reject) => {
      db.invoke({
        name: 'currentUser',
        success: (res) => {
          const r = res.result || {}
          const openid = r.openid || r.openId || ''
          if (!openid) {
            reject(new Error('OPENID_NOT_FOUND'))
            return
          }
          resolve(openid)
        },
        fail: reject
      })
    })
  },

  useRecords(records, sourceText, isRefresh, nextPagination) {
    const sorted = mergePageItems(this.data.records, records, isRefresh).slice().sort((a, b) => {
      const ta = a.create_time || 0
      const tb = b.create_time || 0
      return tb - ta
    })
    const trend = this.buildTrend(sorted)
    this.setData({
      records: sorted,
      trend,
      sourceText,
      loading: false,
      pagination: resolvePaginationState(nextPagination, records.length, isRefresh)
    })
    if (trend.length >= 2) {
      setTimeout(() => this.drawTrendLine(trend), 120)
    }
  },

  loadRecords(isRefresh = false) {
    const currentPagination = isRefresh ? createPaginationState(this.data.pagination.pageSize) : this.data.pagination
    if (!isRefresh && (!currentPagination.hasMore || currentPagination.loading)) {
      return
    }

    const nextPagination = {
      ...currentPagination,
      loading: true
    }

    this.setData({
      loading: isRefresh,
      pagination: nextPagination
    })

    const { skip, limit } = getPaginationQuery(nextPagination)

    this.getOpenId()
      .then((openid) => db.collection('mytest')
        .where({ userid: openid })
        .orderBy('create_time', 'desc')
        .skip(skip)
        .limit(limit)
        .get())
      .then((res) => {
        const normalized = (res.data || []).map((row, index) => normalizeRecord(row, index))
        if (normalized.length || this.data.records.length) {
          wx.setStorageSync('test_history', JSON.stringify(isRefresh ? normalized : this.data.records.concat(normalized)))
          this.useRecords(normalized, '本地记录', isRefresh, nextPagination)
          return
        }

        const localBatch = isRefresh
          ? this.localRecords.slice(0, nextPagination.pageSize)
          : this.localRecords.slice(skip, skip + limit)
        this.useRecords(localBatch, this.localRecords.length ? '本地缓存' : '本地记录', isRefresh, nextPagination)
      })
      .catch((err) => {
        console.error('加载测评记录失败:', err)
        const { skip: localSkip, limit: localLimit } = getPaginationQuery(nextPagination)
        const localBatch = this.localRecords.slice(localSkip, localSkip + localLimit)
        this.useRecords(localBatch, '本地缓存', isRefresh, nextPagination)
        if (!localBatch.length && isRefresh) {
          wx.showToast({ title: '读取失败', icon: 'none' })
        }
      })
      .finally(() => {
        wx.hideLoading()
        wx.stopPullDownRefresh()
      })
  },

  buildTrend(sortedAscHint) {
    const list = (sortedAscHint || []).slice().sort((a, b) => {
      const ta = a.create_time || 0
      const tb = b.create_time || 0
      return ta - tb
    })
    if (!list.length) return []
    const last = list[list.length - 1]
    const same = list.filter((row) => {
      if (last.questionnaire_id != null && row.questionnaire_id != null) {
        return row.questionnaire_id === last.questionnaire_id
      }
      return (row.q_name || '') === (last.q_name || '')
    })
    const tail = same.slice(-8)
    const scores = tail.map((r) => Number(r.score) || 0)
    const max = Math.max(...scores, 1)
    return tail.map((row, idx) => ({
      idx,
      score: row.score,
      pct: Math.round(((Number(row.score) || 0) / max) * 100),
      label: `#${idx + 1}`
    }))
  },

  drawTrendLine(trend) {
    if (!trend || trend.length < 2) return
    const ctx = wx.createCanvasContext('trendLine', this)
    const scores = trend.map((t) => Number(t.score) || 0)
    const max = Math.max(...scores, 1)
    const W = 340
    const H = 110
    const padL = 16
    const padR = 16
    const padT = 10
    const padB = 18
    const nw = W - padL - padR
    const nh = H - padT - padB
    ctx.setStrokeStyle('#cce0f5')
    ctx.setLineWidth(1)
    for (let g = 0; g <= 4; g += 1) {
      const y = padT + (nh * g) / 4
      ctx.beginPath()
      ctx.moveTo(padL, y)
      ctx.lineTo(padL + nw, y)
      ctx.stroke()
    }
    ctx.setStrokeStyle('#4a90d9')
    ctx.setLineWidth(2)
    ctx.beginPath()
    trend.forEach((t, i) => {
      const x = padL + (trend.length === 1 ? nw / 2 : (i / (trend.length - 1)) * nw)
      const y = padT + nh - ((Number(t.score) || 0) / max) * nh
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
    ctx.setFillStyle('#4a90d9')
    trend.forEach((t, i) => {
      const x = padL + (trend.length === 1 ? nw / 2 : (i / (trend.length - 1)) * nw)
      const y = padT + nh - ((Number(t.score) || 0) / max) * nh
      ctx.beginPath()
      ctx.arc(x, y, 3, 0, 2 * Math.PI)
      ctx.fill()
    })
    ctx.draw()
  },

  onPullDownRefresh() {
    this.loadRecords(true)
  },

  onReachBottom() {
    this.loadRecords(false)
  }
})
