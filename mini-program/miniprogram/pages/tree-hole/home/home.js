const content = require('../../../utils/content')
const { getMoodReport, saveQuickMood } = require('../../../utils/psychologyData')
const { businessDate } = require('../../../utils/assessmentContract')
const { MOOD_OPTIONS, EMOTION_TAGS } = require('../../../utils/treeHoleOptions')
const { createPaginationState } = require('../../../utils/pagination')

Page({
  data: {
    moodOptions: MOOD_OPTIONS, selectedMood: '', emotionTags: EMOTION_TAGS, selectedTag: '全部',
    topics: [], totalCount: 0, pagination: createPaginationState(6)
  },
  onShow() {
    this.loadTopics(true)
    this.loadMood()
  },
  async loadMood() {
    try {
      const report = await getMoodReport(businessDate(new Date()))
      this.moodVersion = report?.version || null
      this.setData({ selectedMood: report?.mood || '' })
    } catch (error) { content.showError(error) }
  },
  async loadTopics(refresh) {
    const current = this.data.pagination
    if (!refresh && (current.loading || !current.hasMore)) return
    const page = refresh ? 1 : current.pageIndex + 1
    const sequence = (this.sequence || 0) + 1
    this.sequence = sequence
    this.setData({ pagination: { ...current, loading: true } })
    try {
      const result = await content.query('/tree-posts', {
        tag: this.data.selectedTag === '全部' ? '' : this.data.selectedTag, page, pageSize: current.pageSize
      })
      const topics = await Promise.all(result.items.map(content.topic))
      if (sequence !== this.sequence) return
      this.setData({ topics: refresh ? topics : [...this.data.topics, ...topics], totalCount: result.total,
        pagination: { ...current, pageIndex: page, initialized: true, loading: false, hasMore: page * current.pageSize < result.total } })
    } catch (error) {
      if (sequence === this.sequence) {
        this.setData({ 'pagination.loading': false, 'pagination.initialized': true })
        content.showError(error)
      }
    } finally { wx.stopPullDownRefresh(); wx.hideNavigationBarLoading() }
  },
  selectTag(event) { this.setData({ selectedTag: event.currentTarget.dataset.tag }); this.loadTopics(true) },
  resetFilter() { this.setData({ selectedTag: '全部' }); this.loadTopics(true) },
  async selectMood(event) {
    if (this.savingMood) return
    this.savingMood = true
    const mood = event.currentTarget.dataset.mood
    try {
      const report = await saveQuickMood(mood, businessDate(new Date()), this.moodVersion)
      this.moodVersion = report.version
      this.setData({ selectedMood: report.mood })
      wx.showToast({ title: '心情已记录', icon: 'success' })
    } catch (error) { content.showError(error); await this.loadMood() }
    finally { this.savingMood = false }
  },
  startRecord() { this.goToPublish() },
  goToPublish() { wx.navigateTo({ url: '../publish/publish' }) },
  onPublishClick() { this.goToPublish() },
  onItemClick(event) {
    wx.navigateTo({ url: '../holeDetail/holeDetail?id=' + event.currentTarget.dataset.topicid })
  },
  onPullDownRefresh() { this.loadTopics(true) },
  onReachBottom() { this.loadTopics(false) }
})
