const content = require('../../../../utils/content')
const { createPaginationState } = require('../../../../utils/pagination')
Page({
  data: { articleList: [], loading: true, emptyText: '暂无收藏', pagination: createPaginationState(6) },
  onShow() { this.loadCollectArticles(true) },
  async loadCollectArticles(refresh) {
    const old = this.data.pagination
    if (!refresh && (old.loading || !old.hasMore)) return
    const page = refresh ? 1 : old.pageIndex + 1
    this.setData({ pagination: { ...old, loading: true } })
    try {
      const result = await content.query('/me/bookmarks', { page, pageSize: old.pageSize })
      const items = await Promise.all(result.items.map(async item => {
        const row = item.targetSummary
        return { _id: item.id, articleId: item.targetId, type: item.type, available: item.available,
          title: item.available ? (row.title || '树洞倾诉') : '内容暂不可查看',
          summary: item.available ? (row.summary || row.content) : '原内容已隐藏或下架',
          coverImage: item.available ? await content.media(row.coverMediaId, '/images/logo.png') : '/images/logo.png',
          createdAtText: content.date(item.createdAt) }
      }))
      this.setData({ articleList: refresh ? items : [...this.data.articleList, ...items],
        pagination: { ...old, pageIndex: page, loading: false, initialized: true, hasMore: page * old.pageSize < result.total } })
    } catch (error) { content.showError(error); this.setData({ 'pagination.loading': false }) }
    finally { this.setData({ loading: false }); wx.stopPullDownRefresh() }
  },
  onItemClick(event) {
    const item = this.data.articleList.find(row => row.articleId === event.currentTarget.dataset.articleid)
    if (!item?.available) { content.showError(new Error('该收藏内容暂不可查看')); return }
    const path = item.type === 'TREE_POST' ? '/pages/tree-hole/holeDetail/holeDetail' : '/pages/post/postKnowledgeDetail/postKnowledgeDetail'
    wx.navigateTo({ url: path + '?id=' + item.articleId })
  },
  onPullDownRefresh() { this.loadCollectArticles(true) },
  onReachBottom() { this.loadCollectArticles(false) }
})
