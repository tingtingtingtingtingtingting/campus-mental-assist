// miniprogram/pages/post/postArticleDetail/postArticleDetail.js
const db = wx.cloud.database()
const app = getApp()
const towxml = require('../../../towxml/index')
const analytics = require('../../../utils/analytics')
Page({

  /**
   * 页面的初始数据
   */
  data: {
    article: {
      title: '',
      createTime: '',
      authorName: ''
    },
    markdown_content: 'aaa',
    content: {}
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function (options) {
    const that = this
    const id = options.id
    if (!id) {
      wx.showToast({ title: '缺少文章 id', icon: 'none' })
      return
    }

    const renderMd = (md) => {
      const text = (md == null ? '' : String(md)).trim() || '暂无正文。'
      const result = towxml(text, 'markdown', { theme: 'light' })
      that.setData({ content: result })
    }

    db.collection('post_article')
      .doc(id)
      .get({
        success: function (res) {
          const _article = res.data
          if (!_article || !_article._id) {
            wx.showToast({ title: '文章不存在', icon: 'none' })
            return
          }
          analytics.log('article_open', { tag: _article.tag || '', id: _article._id })
          try {
            const tag = _article.tag
            if (tag) {
              const c = wx.getStorageSync('tag_view_count') || {}
              c[tag] = (c[tag] || 0) + 1
              wx.setStorageSync('tag_view_count', c)
            }
          } catch (e) {}
          that.setData({
            article: {
              title: _article.title || '未命名',
              createTime: _article.create_time || '',
              authorName: _article.author_name || '心晴校园'
            }
          })

          if (_article.inline_markdown && String(_article.inline_markdown).trim()) {
            renderMd(_article.inline_markdown)
            return
          }

          const fileId = _article.content
          if (!fileId || typeof fileId !== 'string') {
            renderMd(_article.description)
            return
          }

          wx.cloud.getTempFileURL({
            fileList: [fileId],
            success: function (urlRes) {
              const u = urlRes.fileList && urlRes.fileList[0] && urlRes.fileList[0].tempFileURL
              if (!u) {
                renderMd(_article.description)
                return
              }
              wx.request({
                url: u,
                success: function (reqRes) {
                  renderMd(reqRes.data)
                },
                fail: function () {
                  renderMd(_article.description)
                }
              })
            },
            fail: function (err) {
              console.error('获取临时文件URL失败:', err)
              renderMd(_article.description)
            }
          })
        },
        fail: function () {
          wx.showToast({ title: '加载失败', icon: 'none' })
        }
      })
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady: function() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function() {

  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide: function() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload: function() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh: function() {

  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom: function() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage: function() {

  }
})