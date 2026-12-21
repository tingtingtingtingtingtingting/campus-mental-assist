import { categories, tags } from '../../../utils/articleCatalog'
const content = require('../../../utils/content')

Page({
  data: { categories: ['全部分类', ...categories], tags: ['全部标签', ...tags], categoryIndex: 0, tagIndex: 0, filterTitle: '', articleList: [], page: 0, loading: false, hasMore: true },
  onLoad(options) {
    this.filterTag = options.tag ? decodeURIComponent(options.tag) : ''
    this.setData({ filterTitle: this.filterTag, categoryIndex: Math.max(0, this.data.categories.indexOf(this.filterTag)) })
    this.load(true)
  },
  async load(refresh) {
    if (!refresh && this.data.loading) return
    const sequence = (this.sequence || 0) + 1
    this.sequence = sequence
    const page = refresh ? 1 : this.data.page + 1
    this.setData({ loading: true })
    try {
      const result = await content.query('/articles', { category: this.filterTag, tag: this.data.tagIndex ? this.data.tags[this.data.tagIndex] : undefined, page, pageSize: 20 })
      const items = await Promise.all(result.items.map(content.article))
      if (sequence !== this.sequence) return
      this.setData({ articleList: refresh ? items : [...this.data.articleList, ...items], page, hasMore: page * 20 < result.total })
    } catch (error) { content.showError(error) }
    finally { if (sequence === this.sequence) this.setData({ loading: false }); wx.stopPullDownRefresh() }
  },
  changeCategory(event) {
    const index = Number(event.detail.value)
    this.filterTag = index ? this.data.categories[index] : ''
    this.setData({ categoryIndex: index, filterTitle: this.filterTag })
    this.load(true)
  },
  changeTag(event) {
    this.setData({ tagIndex: Number(event.detail.value) })
    this.load(true)
  },
  onPullDownRefresh() { this.load(true) },
  onReachBottom() { if (this.data.hasMore) this.load(false) },
  onItemClick(event) {
    const id = event.currentTarget.dataset.id || event.currentTarget.dataset.articleid
    wx.navigateTo({ url: '/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=' + id })
  }
})
