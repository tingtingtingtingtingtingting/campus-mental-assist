const content = require('../../../utils/content')

Page({
  data: { id: '', topic: null, replays: [], content: '', InputBottom: 0,
    canManageTopic: false, voicePlayUrl: '', voiceDurationSec: 0 },
  onLoad(options) { this.setData({ id: options.id }) },
  onShow() { if (this.data.id) this.load() },
  async load() {
    try {
      const raw = await content.request('/tree-posts/' + this.data.id)
      const topic = await content.topic(raw)
      this.setData({ topic, canManageTopic: raw.isOwn && raw.status !== 'DELETED',
        voicePlayUrl: raw.voiceMediaId ? await content.media(raw.voiceMediaId) : '',
        voiceDurationSec: Math.round((raw.voiceDurationMs || 0) / 1000) })
      if (raw.status === 'HIDDEN' || raw.status === 'DELETED') {
        this.setData({ replays: [] })
      } else await this.loadReplies()
    } catch (error) { this.setData({ topic: null, replays: [] }); content.showError(error) }
  },
  async loadReplies() {
    const result = await content.query('/tree-posts/' + this.data.id + '/replies', { pageSize: 100 })
    const replays = await Promise.all(result.items.map(async item => ({
      ...item, _id: item.id, displayTime: content.date(item.createdAt),
      user: { nickName: item.authorDisplayName, avatarUrl: await content.media(item.authorAvatar, '/images/icons/avatar.png') }
    })))
    this.setData({ replays })
  },
  previewImg(event) {
    wx.previewImage({ current: this.data.topic.images[event.currentTarget.dataset.index], urls: this.data.topic.images })
  },
  playVoice() {
    if (!this.data.voicePlayUrl) return
    if (!this.audio) this.audio = wx.createInnerAudioContext()
    this.audio.src = this.data.voicePlayUrl
    this.audio.play()
  },
  onUnload() { if (this.audio) this.audio.destroy() },
  bindKeyInput(event) { this.setData({ content: event.detail.value }) },
  InputFocus(event) { this.setData({ InputBottom: event.detail.height || 0 }) },
  InputBlur() { this.setData({ InputBottom: 0 }) },
  async saveReplay() {
    if (this.saving || !this.data.content.trim()) return
    this.saving = true
    try {
      await content.request('/tree-posts/' + this.data.id + '/replies', 'POST', { content: this.data.content.trim() })
      this.setData({ content: '' })
      await this.loadReplies()
    } catch (error) { content.showError(error) }
    finally { this.saving = false }
  },
  async toggle(kind, enabled) {
    if (this.interacting) return
    this.interacting = true
    try {
      const result = await content.interaction('/tree-posts/' + this.data.id, kind, enabled)
      this.setData({ 'topic.liked': result.liked, 'topic.bookmarked': result.bookmarked,
        'topic.likeCount': result.likeCount, 'topic.bookmarkCount': result.bookmarkCount })
    } catch (error) { content.showError(error) }
    finally { this.interacting = false }
  },
  onLikeClick() { this.toggle('like', !this.data.topic.liked) },
  onBookmarkClick() { this.toggle('bookmark', !this.data.topic.bookmarked) },
  onReportTopic() { content.report('TREE_POST', this.data.id) },
  onReportReply(event) { content.report('TREE_REPLY', event.currentTarget.dataset.id) },
  onTopicAction() {
    wx.showActionSheet({ itemList: ['编辑帖子', '删除帖子'], success: result => {
      if (result.tapIndex === 0) wx.navigateTo({ url: '../publish/publish?topicId=' + this.data.id })
      else wx.showModal({ title: '删除帖子', content: '删除后无法恢复。', success: async choice => {
        if (!choice.confirm) return
        try {
          await content.request('/tree-posts/' + this.data.id + '?version=' + this.data.topic.version, 'DELETE')
          wx.navigateBack()
        } catch (error) { content.showError(error) }
      } })
    } })
  },
  onDeleteReplay(event) {
    const item = this.data.replays.find(row => row.id === event.currentTarget.dataset.id)
    if (!item || !item.canDelete) return
    wx.showModal({ title: '删除回复', content: '确认删除这条回复？', success: async choice => {
      if (!choice.confirm) return
      try {
        await content.request('/tree-replies/' + item.id + '?version=' + item.version, 'DELETE')
        await this.loadReplies()
      } catch (error) { content.showError(error) }
    } })
  }
})
