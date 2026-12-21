import { categories as catalog } from '../../../utils/articleCatalog'
const content = require('../../../utils/content')

const styled = [
  ['all', '全部', '📚', '#667eea'], ['情绪管理', '情绪管理', '😊', '#f093fb'],
  ['学业压力', '学业压力', '📖', '#4facfe'], ['人际关系', '人际关系', '👥', '#43e97b'],
  ['心理科普', '心理科普', '💡', '#fa709a'], ['危机干预', '危机干预', '💬', '#ff6b6b'],
  ['成长发展', '成长发展', '🌱', '#a8edea'], ['热点话题', '热点话题', '🔥', '#ffcc80']
].map(([value, name, icon, color]) => ({ value, name, icon, color }))

const categories = [
  styled[0],
  ...catalog.map(name => styled.find(item => item.value === name)
    || { value: name, name, icon: '📘', color: '#578778' })
]

Page({
  data: {
    categories, selectedCategory: 'all', currentCategoryName: '全部内容',
    searchKeyword: '', isSearching: false, recommendList: [], articleList: [],
    isLoading: false, isRefreshing: false, noMoreData: false, currentPage: 0, pageSize: 10
  },
  onLoad() { this.loadRecommendData(); this.loadArticleData(true) },
  onPullDownRefresh() {
    this.setData({ isRefreshing: true })
    this.loadRecommendData()
    this.loadArticleData(true)
  },
  onReachBottom() {
    if (!this.data.noMoreData && !this.data.isLoading) this.loadArticleData(false)
  },
  async loadRecommendData() {
    try {
      const result = await content.query('/articles/featured', { limit: 5 })
      this.setData({ recommendList: await Promise.all(result.items.map(content.article)) })
    } catch (error) { content.showError(error) }
  },
  async loadArticleData(refresh) {
    if (!refresh && this.data.isLoading) return
    const sequence = (this.sequence || 0) + 1
    this.sequence = sequence
    const page = refresh ? 1 : this.data.currentPage + 1
    this.setData({ isLoading: true })
    try {
      const result = await content.query('/articles', {
        category: this.data.selectedCategory === 'all' ? '' : this.data.selectedCategory,
        keyword: this.data.searchKeyword, page, pageSize: this.data.pageSize
      })
      const items = await Promise.all(result.items.map(content.article))
      if (sequence !== this.sequence) return
      this.setData({ articleList: refresh ? items : [...this.data.articleList, ...items],
        currentPage: page, noMoreData: page * this.data.pageSize >= result.total })
    } catch (error) { if (sequence === this.sequence) content.showError(error) }
    finally {
      if (sequence === this.sequence) {
        this.setData({ isLoading: false, isRefreshing: false, isSearching: false })
        wx.stopPullDownRefresh()
      }
    }
  },
  onCategoryChange(event) {
    const category = event.currentTarget.dataset.category
    this.setData({ selectedCategory: category, currentCategoryName: category === 'all' ? '全部内容' : category })
    this.loadArticleData(true)
  },
  onSearchInput(event) {
    this.setData({ searchKeyword: event.detail.value, isSearching: true })
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.loadArticleData(true), 300)
  },
  onSearch() { clearTimeout(this.timer); this.loadArticleData(true) },
  onClearSearch() { this.setData({ searchKeyword: '' }); this.onSearch() },
  viewMoreRecommend() { this.setData({ selectedCategory: 'all', currentCategoryName: '全部内容' }); this.loadArticleData(true) },
  goToDetail(event) {
    wx.navigateTo({ url: '/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=' + event.currentTarget.dataset.id })
  },
  onFeedBack() { wx.navigateTo({ url: '/pages/mine/advance/advance' }) },
  onUnload() { clearTimeout(this.timer) }
})
