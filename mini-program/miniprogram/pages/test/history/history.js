const { businessDate } = require('../../../utils/assessmentContract')
const { listAssessments } = require('../../../utils/psychologyData')
const {
  versionOptions,
  measurementTrend,
  assessmentCard
} = require('../../../utils/psychologyViews')

Page({
  data: {
    records: [],
    total: 0,
    scaleCount: 0,
    recentDate: '暂无',
    filters: [],
    filterIndex: 0,
    versions: [],
    versionIndex: 0,
    trend: [],
    hasMore: false,
    page: 1
  },

  onShow() {
    this.updateView(true)
  },

  async updateView(reset = false) {
    let all
    try { all = reset || !this.assessments ? await listAssessments() : this.assessments }
    catch (error) { wx.showToast({ title: error.message, icon: 'none' }); return }
    this.assessments = all
    const filters = [
      { id: 'all', label: '全部量表' },
      ...new Map(
        all.map((item) => [item.scaleId, { id: item.scaleId, label: item.scaleTitle }])
      ).values()
    ]
    const filterId = this.data.filters[this.data.filterIndex]?.id || 'all'
    const filterIndex = Math.max(
      0,
      filters.findIndex((item) => item.id === filterId)
    )
    const filtered =
      filters[filterIndex].id === 'all'
        ? all
        : all.filter((item) => item.scaleId === filters[filterIndex].id)
    const versions = versionOptions(filtered)
    const current = this.data.versions[this.data.versionIndex]?.id
    const versionIndex = Math.max(
      0,
      versions.findIndex((item) => item.id === current)
    )
    const page = reset ? 1 : this.data.page
    const records = filtered.slice(0, page * 10).map(assessmentCard)
    this.setData({
      records,
      filters,
      filterIndex,
      versions,
      versionIndex,
      page,
      total: all.length,
      scaleCount: filters.length - 1,
      recentDate: all[0] ? businessDate(all[0].submittedAt) : '暂无',
      trend: measurementTrend(filtered, versions[versionIndex]?.id),
      hasMore: records.length < filtered.length
    })
  },

  changeFilter(e) {
    this.setData({ filterIndex: Number(e.detail.value) }, () => this.updateView(true))
  },
  changeVersion(e) {
    this.setData({ versionIndex: Number(e.detail.value) }, () => this.updateView())
  },
  openReport(e) {
    wx.navigateTo({
      url: `/pages/test/conclusion/conclusion?assessmentId=${encodeURIComponent(e.currentTarget.dataset.id)}`
    })
  },
  goTest() {
    wx.navigateTo({ url: '/pages/test/home/home' })
  },
  onPullDownRefresh() {
    this.updateView(true)
    wx.stopPullDownRefresh()
  },
  onReachBottom() {
    if (this.data.hasMore) this.setData({ page: this.data.page + 1 }, () => this.updateView())
  }
})
