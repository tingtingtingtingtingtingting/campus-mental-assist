Page({
  onLoad(options) {
    wx.redirectTo({ url: '/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=' + encodeURIComponent(options.id || '') })
  }
})
