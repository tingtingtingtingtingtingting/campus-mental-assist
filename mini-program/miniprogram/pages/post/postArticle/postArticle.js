// miniprogram/pages/post/post_article/post-article.js
const db = require('../../../utils/localData')
const _ = db.command
Page({
  filterTag: '',

  /**
   * 页面的初始数据
   */
  data: {
    filterTitle: '',
    tag: {
      tagTitle: '',
      tagColor: ''
    },
    article: {
      id: '',
      title: '',
      img: '',
      description: '',
      tag: '',
      authorID: '',
      authorName: ''
    },
    articleList: []
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function (options) {
    const t = options.tag ? decodeURIComponent(options.tag) : ''
    this.filterTag = t
    if (t) {
      wx.setNavigationBarTitle({ title: '专题 · ' + t })
      this.setData({ filterTitle: t })
    }
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady: function () {
    const that = this
    that.setData({ articleList: [] })
    db.collection('post_article')
      .where(_.or([{ audit_status: 'published' }, { audit_status: _.exists(false) }]))
      .get({
        success: function (res) {
          let list = res.data || []
          if (that.filterTag) {
            list = list.filter(function (item) {
              return item.tag === that.filterTag
            })
          }
          let articleList = list.map(function (item) {
            return {
              id: item._id,
              title: item.title,
              img: item.img,
              description: item.description,
              tag: item.tag,
              authorID: item.author_id,
              authorName: item.author_name
            }
          })
          try {
            const viewed = wx.getStorageSync('tag_view_count') || {}
            articleList = articleList.slice().sort(function (a, b) {
              const ta = viewed[a.tag] || 0
              const tb = viewed[b.tag] || 0
              return tb - ta
            })
          } catch (e) {}
          that.setData({ articleList })
        }
      })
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

  },

  GetArticle() {
    var that = this
    db.collection('post_article').get({
      success: function(res) {
        var item = res.data[0];
        console.log(item.title);
        // that.data.articleList.push(list[0]);
        that.setData({
          article: {
            title: item.title,
            img: item.img,
            description: item.description,
            tags: [],
            authorID: item.author_id,
            authorName: item.author_name
          }
        })

        // list.map(function(item, index)  {     // 遍历bai数du组zhidao
        //   var article = {
        //     title: item.title,
        //     img: item.img,
        //     description: item.description,
        //     tags: [],
        //     authorID: item.author_id,
        //     authorName: item.author_name
        //   }
        //   that.data.articleList.push(article);
        // });
      }
    })
  }
})