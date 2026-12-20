const content = require('../../../../utils/content')
const { createPaginationState } = require('../../../../utils/pagination')
Page({
  data: { topics: [], loading: true, pagination: createPaginationState(6) },
  onShow() { this.loadTopics(true) },
  async loadTopics(refresh) {
    const old = this.data.pagination
    if (!refresh && (old.loading || !old.hasMore)) return
    const page = refresh ? 1 : old.pageIndex + 1
    this.setData({ pagination: { ...old, loading: true } })
    try {
      const result = await content.query('/me/tree-posts', { page, pageSize: old.pageSize })
      const topics = await Promise.all(result.items.map(content.topic))
      this.setData({ topics: refresh ? topics : [...this.data.topics, ...topics],
        pagination: { ...old, pageIndex: page, initialized: true, loading: false, hasMore: page * old.pageSize < result.total } })
    } catch (error) { content.showError(error); this.setData({ 'pagination.loading': false }) }
    finally { this.setData({ loading: false }); wx.stopPullDownRefresh() }
  },
  onItemClick(event) {
    wx.navigateTo({ url: '/pages/tree-hole/holeDetail/holeDetail?id=' + event.currentTarget.dataset.topicid })
  },
  onTopicManage(event) {
    const id = event.currentTarget.dataset.topicId || event.currentTarget.dataset.topicid
    const item = this.data.topics.find(row => row.id === id)
    if (!item || item.status === 'DELETED') return
    wx.showActionSheet({ itemList: ['编辑帖子', '删除帖子'], success: result => {
      if (result.tapIndex === 0) wx.navigateTo({ url: '/pages/tree-hole/publish/publish?topicId=' + id })
      else wx.showModal({ title: '删除帖子', content: '删除后无法恢复。', success: async choice => {
        if (!choice.confirm) return
        try { await content.request('/tree-posts/' + id + '?version=' + item.version, 'DELETE'); this.loadTopics(true) }
        catch (error) { content.showError(error) }
      } })
    } })
  },
  onPullDownRefresh() { this.loadTopics(true) },
  onReachBottom() { this.loadTopics(false) }
})
