// pages/post/post.js
const db = wx.cloud.database()
const app = getApp()
const analytics = require('../../../utils/analytics')
const userProfile = require('../../../utils/userProfile')

const PRIVACY_STORAGE_KEY = 'xinqing_campus_privacy_v1'

const PRIVACY_MODAL = {
  title: '隐私与用户协议摘要',
  content:
    '「心晴校园」用于校园心理健康科普、自助测评、匿名倾诉与 AI 情绪疏导等非医疗场景。\n\n' +
    '您提交的内容将按微信云开发安全规范存储，用于提供服务与产品改进；AI 与测评结果不构成医学诊断。\n\n' +
    '遇危机时请优先联系身边人、校心理中心或急救电话（110/120）。\n\n' +
    '点击「同意并继续」表示您已阅读并理解上述说明。',
  confirmText: '同意并继续',
  cancelText: '暂不同意'
}

Page({

  /**
   * 页面的初始数据
   */
  data: {
    // 轮播图 - 心理健康主题图片
    bannerList: [
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80',
      'https://images.unsplash.com/photo-1559027615-cd4628902d4a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2074&q=80',
      'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2076&q=80'
    ],
    
    // 今日推荐
    todayRecommend: {
      title: '心晴驿站 · 今日小贴士',
      content: '保持规律作息与适度运动，有助于稳定情绪。需要倾诉时可使用树洞，需要专业支持请通过「咨询预约」联系心理中心。',
      type: 'tip'
    },
    
    // 最近文章
    articleList: [],
    
    // 紧急求助（心理援助热线，非医疗急救）
    emergencyContact: {
      phone: '01082951332',
      line2: '北京心理危机研究与干预热线（非急救）',
      available: true
    },
    
    postElements: [{
      title: '心理百科',
      name: 'Article',
      discription: '心晴驿站心理科普',
      img: 'cloud://a-1007-d9gnmp4sr92f08284/post_home_image/文章功能图片.jpg',
      icon: 'vipcard',
      url: '/pages/post/postKnowledge/postKnowledge'
    },
    {
      title: 'AI咨询',
      name: 'AIConsultation',
      discription: '陪你梳理情绪与压力感受',
      img: 'cloud://a-1007-d9gnmp4sr92f08284/post_home_image/音乐功能图片.JPG',
      icon: 'newsfill',
      url: '/pages/ai-consult/home/home'
    },
    {
      title: '心理测评',
      name: 'Test',
      discription: '专业心理测试',
      img: 'cloud://a-1007-d9gnmp4sr92f08284/post_home_image/知识功能图片.jpg',
      icon: 'list',
      url: '/pages/test/home/home'
    },
    {
      title: '咨询预约',
      name: 'Consult',
      discription: '心理咨询预约与咨询师介绍',
      img: 'cloud://a-1007-d9gnmp4sr92f08284/post_home_image/音乐功能图片.JPG',
      icon: 'peoplefill',
      url: '/pages/consult/consult'
    },
    {
      title: '树洞',
      name: 'TreeHole',
      discription: '匿名倾诉空间',
      img: 'cloud://a-1007-d9gnmp4sr92f08284/post_home_image/疗法功能图片.jpg',
      icon: 'search',
      url: '/pages/tree-hole/home/home'
    }
  ]
  },

  /**
   * 紧急求助
   */
  onSOS() {
    const phone = this.data.emergencyContact.phone
    wx.showModal({
      title: '紧急求助',
      content:
        `将拨打心理援助热线：${phone}（北京心理危机研究与干预中心）。\n\n` +
        '本号码用于心理困扰支持与转介，不可替代医疗急救。若有人身安全威胁、急性病症或需紧急处置，请立即拨打 110 或 120。\n\n' +
        '是否继续拨打？',
      confirmText: '立即拨打',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          wx.makePhoneCall({
            phoneNumber: phone
          })
        }
      }
    })
  },

  /**
   * 导航到指定页面
   */
  navigateTo(e) {
    const url = e.currentTarget.dataset.url;
    if (url) {
      // 检查是否是tabBar页面（只有app.json中配置的tabBar页面才使用switchTab）
      const tabBarPages = [
        '/pages/post/home/home',
        '/pages/ai-consult/home/home',
        '/pages/tree-hole/home/home',
        '/pages/mine/home/home'
      ];
      
      if (tabBarPages.includes(url)) {
        wx.switchTab({
          url: url
        });
      } else {
        wx.navigateTo({
          url: url
        });
      }
    }
  },

  /**
   * 查看今日推荐详情
   */
  viewTodayRecommend() {
    wx.showModal({
      title: this.data.todayRecommend.title,
      content: this.data.todayRecommend.content,
      showCancel: false,
      confirmText: '知道了'
    });
  },

  /**
   * 获取最近的心理文章
   */
  getRecentArticles: function() {
    const that = this
    const _ = db.command
    db.collection('post_article')
      .where(
        _.or([{ audit_status: 'published' }, { audit_status: _.exists(false) }])
      )
      .limit(40)
      .get({
        success: function(res) {
          const rows = (res.data || []).slice().sort((a, b) => {
            const ta = String(a.create_time || '')
            const tb = String(b.create_time || '')
            return tb.localeCompare(ta)
          }).slice(0, 4)
          let articleList = rows.map(item => ({
            id: item._id,
            title: item.title,
            description: item.description,
            imageUrl: item.img,
            createTime: item.create_time,
            authorName: item.author_name,
            tag: item.tag,
            url: `/pages/post/postArticleDetail/postArticleDetail?id=${item._id}`
          }))
          try {
            const viewed = wx.getStorageSync('tag_view_count') || {}
            articleList = articleList.slice().sort((a, b) => {
              return (viewed[b.tag] || 0) - (viewed[a.tag] || 0)
            })
          } catch (e) {}
          that.setData({ articleList })
        },
        fail: function(err) {
          console.error('获取文章列表失败:', err);
          wx.showToast({
            title: '获取文章失败',
            icon: 'none'
          });
        }
      });
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function(options) {
    this.getRecentArticles()
  },

  maybeShowPrivacyNotice: function () {
    try {
      if (wx.getStorageSync(PRIVACY_STORAGE_KEY)) return
    } catch (e) {}
    wx.showModal({
      title: PRIVACY_MODAL.title,
      content: PRIVACY_MODAL.content,
      confirmText: PRIVACY_MODAL.confirmText,
      cancelText: PRIVACY_MODAL.cancelText,
      success: (res) => {
        if (res.confirm) {
          try {
            wx.setStorageSync(PRIVACY_STORAGE_KEY, '1')
          } catch (e) {}
          userProfile.syncPrivacyAgreed()
        }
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
  onShow: function () {
    this.maybeShowPrivacyNotice()
    analytics.logPageViewOnce('post_home')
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