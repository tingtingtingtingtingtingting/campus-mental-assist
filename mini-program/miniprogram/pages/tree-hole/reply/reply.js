const content = require('../../../utils/content')
Page({
  data: { id: '', content: '', user: {} },
  onLoad(options) {
    this.setData({ id: options.id, user: { nickName: wx.getStorageSync('userNickname'), avatarUrl: wx.getStorageSync('userAvatarUrl') } })
  },
  bindKeyInput(event) { this.setData({ content: event.detail.value }) },
  async saveReplay() {
    if (!this.data.content.trim() || this.saving) return
    this.saving = true
    try {
      await content.request('/tree-posts/' + this.data.id + '/replies', 'POST', { content: this.data.content.trim() })
      wx.navigateBack()
    } catch (error) { content.showError(error) }
    finally { this.saving = false }
  }
})
