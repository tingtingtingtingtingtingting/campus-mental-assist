const content = require('../../../utils/content')

Page({
  data: { filterTitle: '', articleList: [], page: 0, loading: false, hasMore: true },
  onLoad(options) {
    this.filterTag = options.tag ? decodeURIComponent(options.tag) : ''
    this.setData({ filterTitle: this.filterTag })
    this.load(true)
  },
  async load(refresh) {
    if (this.data.loading) return
    const page = refresh ? 1 : this.data.page + 1
    this.setData({ loading: true })
    try {
      const result = await content.query('/articles', { type: 'ARTICLE', category: this.filterTag, page, pageSize: 20 })
      const items = await Promise.all(result.items.map(content.article))
      this.setData({ articleList: refresh ? items : [...this.data.articleList, ...items], page, hasMore: page * 20 < result.total })
    } catch (error) { content.showError(error) }
    finally { this.setData({ loading: false }); wx.stopPullDownRefresh() }
  },
  onPullDownRefresh() { this.load(true) },
  onReachBottom() { if (this.data.hasMore) this.load(false) },
  onItemClick(event) {
    const id = event.currentTarget.dataset.id || event.currentTarget.dataset.articleid
    wx.navigateTo({ url: '/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=' + id })
  }
})
