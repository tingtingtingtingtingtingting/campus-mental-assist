const db = wx.cloud.database()
const app = getApp()
// const {
//   createPaginationState,
//   getPaginationQuery,
//   resolvePaginationState,
//   mergePageItems
// } = require('../../../../utils/pagination')

// 3条收藏模拟数据，取自上面知识库文章，分类分别对应 study、emotion、relation
const MOCK_COLLECT_LIST = [
  {
    _id: "collect_001",
    articleId: "1",
    title: "考试焦虑怎么办？心理老师来支招",
    coverImage: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=400",
    summary: "考试是学生学习过程中不可避免的环节，但过度焦虑会影响发挥。本文将介绍几种有效的缓解考试焦虑的方法。",
    createdAt: new Date("2026-10-20 16:22:00")
  },
  {
    _id: "collect_002",
    articleId: "8",
    title: "正念练习：缓解焦虑的有效方法",
    coverImage: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400",
    summary: "正念练习是一种有效的缓解焦虑的方法。本文介绍几种简单的正念练习技巧，帮助你在日常生活中保持平静。",
    createdAt: new Date("2026-10-22 09:15:00")
  },
  {
    _id: "collect_003",
    articleId: "3",
    title: "如何与室友建立良好的宿舍关系",
    coverImage: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400",
    summary: "宿舍是大学生活的重要组成部分，良好的宿舍关系能让大学生活更加愉快。本文分享几个建立良好宿舍关系的技巧。",
    createdAt: new Date("2026-10-25 21:08:00")
  }
]

Page({
  data: {
    articleList: [],
    loading: true,
    emptyText: '暂无收藏文章',
    pagination: {
      page: 1,
      pageSize: 6,
      hasMore: false,
      loading: false,
      initialized: true
    }
  },

  onShow() {
    this.loadCollectArticles(true)
  },

  getOpenId() {
    if (app.globalData.openid) {
      return Promise.resolve(app.globalData.openid)
    }
    return new Promise((resolve) => {
      resolve("mock_openid_001")
    })
  },

  normalizeArticles(list = []) {
    return list.map((item) => ({
      _id: item._id,
      articleId: item.articleId || '',
      title: item.title || '未命名文章',
      coverImage: item.coverImage || '/images/default/article-cover.png',
      summary: item.summary || '暂无摘要',
      createdAtText: this.formatTime(item.createdAt)
    }))
  },

  loadCollectArticles(isRefresh = false) {
    this.setData({
      loading: isRefresh,
      emptyText: '暂无收藏文章'
    })

    setTimeout(() => {
      const normalized = this.normalizeArticles(MOCK_COLLECT_LIST)
      this.setData({
        articleList: normalized,
        loading: false,
        pagination: {
          page: 1,
          pageSize: 6,
          hasMore: false,
          loading: false,
          initialized: true
        }
      })
    }, 600)

    /* ========= 原真实数据库分页代码，注释 =========
    const currentPagination = isRefresh ? createPaginationState(this.data.pagination.pageSize) : this.data.pagination
    if (!isRefresh && (!currentPagination.hasMore || currentPagination.loading)) {
      return
    }

    const nextPagination = {
      ...currentPagination,
      loading: true
    }

    this.setData({
      loading: isRefresh,
      pagination: nextPagination,
      emptyText: '暂无收藏文章'
    })

    const { skip, limit } = getPaginationQuery(nextPagination)

    this.getOpenId()
      .then((openid) => db.collection('knowledge_collects')
        .where({ openid })
        .orderBy('createdAt', 'desc')
        .skip(skip)
        .limit(limit)
        .get())
      .then((res) => {
        const normalized = this.normalizeArticles(res.data || [])
        const articleList = mergePageItems(this.data.articleList, normalized, isRefresh)
        const pagination = resolvePaginationState(nextPagination, normalized.length, isRefresh)

        this.setData({
          articleList,
          loading: false,
          pagination
        })
      })
      .catch((err) => {
        console.error('加载收藏文章失败:', err)
        this.setData({
          articleList: isRefresh ? [] : this.data.articleList,
          loading: false,
          emptyText: '收藏文章加载失败',
          pagination: {
            ...nextPagination,
            loading: false,
            initialized: true
          }
        })
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
    */
  },

  formatTime(timeValue) {
    if (!timeValue) return ''

    const raw = timeValue instanceof Date
      ? timeValue
      : timeValue.toDate
        ? timeValue.toDate()
        : new Date(timeValue)

    if (Number.isNaN(raw.getTime())) return ''

    const year = raw.getFullYear()
    const month = String(raw.getMonth() + 1).padStart(2, '0')
    const day = String(raw.getDate()).padStart(2, '0')
    const hour = String(raw.getHours()).padStart(2, '0')
    const minute = String(raw.getMinutes()).padStart(2, '0')

    return `${year}-${month}-${day} ${hour}:${minute}`
  },

  onItemClick(event) {
    const { articleid } = event.currentTarget.dataset
    if (!articleid) {
      wx.showToast({
        title: '文章不存在',
        icon: 'none'
      })
      return
    }
    wx.navigateTo({
      url: `/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=${articleid}`
    })
  },

  onPullDownRefresh() {
    this.loadCollectArticles(true)
    wx.stopPullDownRefresh()
  },

  onReachBottom() {
    // 只有3条模拟数据，无更多
  }
})
