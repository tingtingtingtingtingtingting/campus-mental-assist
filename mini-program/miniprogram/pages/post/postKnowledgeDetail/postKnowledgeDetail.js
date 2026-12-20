const content = require('../../../utils/content')
const towxml = require('../../../towxml/index')

Page({
  data: {
    article: null, comments: [], relatedArticles: [], showSkeleton: true, loading: true,
    commentInput: '', commentLoading: false, isLiked: false, isCollected: false,
    likeCount: 0, collectCount: 0, commentCount: 0, showBackTop: false, scrollTop: 0
  },
  onLoad(options) {
    this.articleId = options.id
    this.viewId = Date.now() + '-' + Math.random().toString(36).slice(2)
    this.loadArticle()
  },
  async loadArticle() {
    try {
      const path = '/articles/' + this.articleId
      const raw = await content.request(path)
      const item = await content.article(raw)
      item.content = raw.content
      this.setData({
        article: item, renderedContent: towxml(raw.content || '', raw.contentFormat === 'RICH_TEXT' ? 'html' : 'markdown', { theme: 'light' }),
        isLiked: raw.liked, isCollected: raw.bookmarked, likeCount: raw.likeCount,
        collectCount: raw.bookmarkCount, commentCount: raw.commentCount
      })
      const views = await content.request(path + '/views', 'POST', { clientViewId: this.viewId })
      this.setData({ 'article.viewCount': views.viewCount })
      const related = await content.query(path + '/related', { limit: 3 })
      this.setData({ relatedArticles: await Promise.all(related.items.map(content.article)) })
      await this.loadComments()
    } catch (error) { content.showError(error) }
    finally { this.setData({ showSkeleton: false, loading: false }) }
  },
  async loadComments() {
    const result = await content.query('/articles/' + this.articleId + '/comments', { pageSize: 100 })
    const comments = await Promise.all(result.items.map(async item => ({
      ...item, _id: item.id, userName: item.authorDisplayName,
      avatarUrl: await content.media(item.authorAvatar, '/images/icons/avatar.png'),
      timeText: content.date(item.createdAt)
    })))
    this.setData({ comments, commentCount: result.total })
  },
  onCommentInput(event) { this.setData({ commentInput: event.detail.value }) },
  async submitComment() {
    if (this.data.commentLoading || !this.data.commentInput.trim()) return
    this.setData({ commentLoading: true })
    try {
      await content.request('/articles/' + this.articleId + '/comments', 'POST', { content: this.data.commentInput.trim() })
      this.setData({ commentInput: '' })
      await this.loadComments()
    } catch (error) { content.showError(error) }
    finally { this.setData({ commentLoading: false }) }
  },
  async onDeleteComment(event) {
    const item = this.data.comments.find(row => row.id === event.currentTarget.dataset.id)
    if (!item || !item.canDelete) return
    try {
      await content.request('/article-comments/' + item.id + '?version=' + item.version, 'DELETE')
      await this.loadComments()
    } catch (error) { content.showError(error) }
  },
  onReportComment(event) { content.report('ARTICLE_COMMENT', event.currentTarget.dataset.id) },
  async toggle(kind, enabled) {
    if (this.interacting) return
    this.interacting = true
    try {
      const item = await content.interaction('/articles/' + this.articleId, kind, enabled)
      this.setData({ isLiked: item.liked, isCollected: item.bookmarked, likeCount: item.likeCount, collectCount: item.bookmarkCount })
    } catch (error) { content.showError(error) }
    finally { this.interacting = false }
  },
  onLike() { this.toggle('like', !this.data.isLiked) },
  onCollect() { this.toggle('bookmark', !this.data.isCollected) },
  goToRelatedArticle(event) {
    wx.redirectTo({ url: '/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=' + event.currentTarget.dataset.id })
  },
  onBackTop() { this.setData({ scrollTop: 0 }) },
  onPageScroll(event) { this.setData({ showBackTop: (event.detail?.scrollTop || event.scrollTop || 0) > 300 }) },
  goBack() { wx.navigateBack() },
  onShareAppMessage() { return { title: this.data.article?.title || '心理知识', path: '/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=' + this.articleId } }
})
