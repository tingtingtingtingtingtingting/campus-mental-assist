const app = getApp()
const db = wx.cloud.database()
const dbCommand = db.command
const { MOOD_OPTIONS, EMOTION_TAGS, getMoodEmoji, getTagEmoji } = require('../../../utils/treeHoleOptions')
const {
  createPaginationState,
  getPaginationQuery,
  resolvePaginationState,
  mergePageItems
} = require('../../../utils/pagination')

// ========== 3条模拟树洞数据 ==========
const mockTopics = [
  {
    _id: "mock_001",
    hidden: false,
    mood: "焦虑",
    tags: ["焦虑"],
    content: "最近一直在赶项目和准备面试，每天都睡不好，明明已经很努力了，但还是会忍不住怀疑自己是不是不够好。",
    date: new Date(Date.now() - 1000 * 60 * 25), // 25分钟前
    likeCount: 12,
    commentCount: 3,
    user: {
      isAnonymous: true,
      nickName: "",
      avatarUrl: ""
    }
  },
  {
    _id: "mock_002",
    hidden: false,
    mood: "难过",
    tags: ["难过"],
    content: "好像越来越害怕和别人深度相处了，很怕付出真心之后又落空，慢慢习惯把情绪藏起来，表面装作没事。",
    date: new Date(Date.now() - 1000 * 60 * 60 * 3), // 3小时前
    likeCount: 26,
    commentCount: 7,
    user: {
      isAnonymous: true,
      nickName: "",
      avatarUrl: ""
    }
  },
  {
    _id: "mock_003",
    hidden: false,
    mood: "开心",
    tags: ["开心"],
    content: "今天傍晚看到很好看的晚霞，风轻轻吹过来的时候，突然觉得生活也没有那么糟糕，希望大家都能找到属于自己的小温柔。",
    date: new Date(Date.now() - 1000 * 60 * 60 * 12), // 12小时前
    likeCount: 41,
    commentCount: 9,
    user: {
      isAnonymous: true,
      nickName: "",
      avatarUrl: ""
    }
  }
]

function formatRelativeTime(value) {
  if (!value) return '时间未知'
  const timestamp = typeof value === 'number' ? value : new Date(value).getTime()
  if (!timestamp || Number.isNaN(timestamp)) return '时间未知'

  const minute = 60 * 1000
  const hour = minute * 60
  const day = hour * 24
  const week = day * 7
  const month = day * 30
  const year = month * 12
  const diffValue = Date.now() - timestamp

  if (diffValue < minute) return '刚刚'
  if (diffValue < hour) return `${parseInt(diffValue / minute, 10)}分钟前`
  if (diffValue < day) return `${parseInt(diffValue / hour, 10)}小时前`
  if (diffValue < week) return `${parseInt(diffValue / day, 10)}天前`
  if (diffValue < month) return `${parseInt(diffValue / week, 10)}周前`
  if (diffValue < year) return `${parseInt(diffValue / month, 10)}月前`
  return `${parseInt(diffValue / year, 10)}年前`
}

Page({
  data: {
    topics: [],
    totalCount: 0,
    emotionTags: EMOTION_TAGS,
    selectedTag: '全部',
    moodOptions: MOOD_OPTIONS,
    selectedMood: '',
    isRecording: false,
    recordTime: '00:00',
    recordTimer: null,
    pagination: createPaginationState(6)
  },

  onLoad() {
    const env = (app.globalData && app.globalData.cloudEnv) || require('../../../config/env').CLOUD_ENV
    wx.cloud.init({ env, traceUser: true })

    try {
      const todayMood = wx.getStorageSync('todayMood') || {}
      const today = new Date().toISOString().split('T')[0]
      if (todayMood.date === today && todayMood.mood) {
        this.setData({ selectedMood: todayMood.mood })
      }
    } catch (err) {}
  },

  onShow() {
    this.loadTopics(true)
  },

  buildTopicQuery() {
    const where = {
      hidden: dbCommand.neq(true)
    }

    if (this.data.selectedTag !== '全部') {
      where.tags = dbCommand.all([this.data.selectedTag])
    }

    return db.collection('topic').where(where).orderBy('date', 'desc')
  },

  normalizeTopics(list = []) {
    return list.map((item) => ({
      ...item,
      displayDate: formatRelativeTime(item.date)
    }))
  },

  loadTopics(isRefresh = false) {
    const currentPagination = isRefresh ? createPaginationState(this.data.pagination.pageSize) : this.data.pagination
    if (!isRefresh && (!currentPagination.hasMore || currentPagination.loading)) {
      return
    }

    const nextPagination = {
      ...currentPagination,
      loading: true
    }

    this.setData({ pagination: nextPagination })

    const { skip, limit } = getPaginationQuery(nextPagination)
    this.buildTopicQuery()
      .skip(skip)
      .limit(limit)
      .get({
        success: (res) => {
          let list = res.data || []
          // 👉 如果数据库为空，使用模拟数据
          if (list.length === 0 && isRefresh) {
            list = mockTopics
          }
          const normalized = this.normalizeTopics(list)
          const topics = mergePageItems(this.data.topics, normalized, isRefresh)
          const pagination = resolvePaginationState(nextPagination, normalized.length, isRefresh)
          this.setData({
            topics,
            totalCount: topics.length,
            pagination
          })
        },
        fail: () => {
          // 👉 云请求失败的时候，也兜底展示mock
          if(isRefresh){
            const normalized = this.normalizeTopics(mockTopics)
            this.setData({
              topics: normalized,
              totalCount: normalized.length,
              pagination: {
                ...nextPagination,
                loading: false,
                initialized: true,
                hasMore: false
              }
            })
          }else{
            this.setData({
              pagination: {
                ...nextPagination,
                loading: false,
                initialized: true
              }
            })
          }
        },
        complete: () => {
          wx.hideNavigationBarLoading()
          wx.stopPullDownRefresh()
        }
      })
  },

  selectTag(e) {
    const tag = e.currentTarget.dataset.tag
    this.setData({ selectedTag: tag })
    this.loadTopics(true)
  },

  resetFilter() {
    this.setData({ selectedTag: '全部' })
    this.loadTopics(true)
  },

  selectMood(e) {
    const mood = e.currentTarget.dataset.mood
    this.setData({ selectedMood: mood })
    try {
      wx.setStorageSync('todayMood', {
        mood,
        date: new Date().toISOString().split('T')[0]
      })
    } catch (err) {}
    wx.showToast({ title: '心情已记录', icon: 'success' })
  },

  getMoodEmoji(mood) {
    return getMoodEmoji(mood)
  },

  getTagEmoji(tag) {
    return getTagEmoji(tag)
  },

  startRecord() {
    if (this.data.isRecording) return

    this.setData({
      isRecording: true,
      recordTime: '00:00'
    })

    let seconds = 0
    this.data.recordTimer = setInterval(() => {
      seconds += 1
      const mins = Math.floor(seconds / 60).toString().padStart(2, '0')
      const secs = (seconds % 60).toString().padStart(2, '0')
      this.setData({ recordTime: `${mins}:${secs}` })
    }, 1000)

    wx.showToast({ title: '开始录音', icon: 'none' })
  },

  stopRecord() {
    if (!this.data.isRecording) return

    clearInterval(this.data.recordTimer)
    this.setData({ isRecording: false })

    wx.showModal({
      title: '录音完成',
      content: `录音时长：${this.data.recordTime}，是否保存？`,
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '已保存', icon: 'success' })
        }
      }
    })
  },

  goToPublish() {
    wx.navigateTo({ url: '../publish/publish' })
  },

  onItemClick(event) {
    const id = event.currentTarget.dataset.topicid
    const openid = event.currentTarget.dataset.openid
    wx.navigateTo({
      url: `../holeDetail/holeDetail?id=${id}&openid=${openid}`
    })
  },

  onLike(e) {
    e.stopPropagation()
    const id = e.currentTarget.dataset.id

    db.collection('topic').doc(id).get({
      success: (res) => {
        const item = res.data || {}
        const newCount = (item.likeCount || 0) + (item.liked ? -1 : 1)

        db.collection('topic').doc(id).update({
          data: {
            likeCount: newCount,
            liked: !item.liked
          },
          success: () => {
            this.loadTopics(true)
          }
        })
      }
    })
  },

  onPublishClick() {
    wx.navigateTo({ url: '../publish/publish' })
  },

  onPullDownRefresh() {
    wx.showNavigationBarLoading()
    this.loadTopics(true)
  },

  onReachBottom() {
    this.loadTopics(false)
  }
})
