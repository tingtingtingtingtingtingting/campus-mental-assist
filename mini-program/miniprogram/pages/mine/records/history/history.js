const app = getApp()
const db = wx.cloud.database()
const {
  createPaginationState,
  getPaginationQuery,
  resolvePaginationState,
  mergePageItems
} = require('../../../../utils/pagination')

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

// 6条树洞倾诉模拟数据
const MOCK_TOPICS = [
  {
    _id: "topic_001",
    date: new Date(Date.now() - 2 * 60 * 60 * 1000),
    content: "最近保研压力好大，一边准备面试一边担心结果，经常夜里睡不着，不知道自己能不能如愿上岸。",
    images: [],
    user: {
      avatarUrl: "https://thirdwx.qlogo.cn/mmopen/vi_32/Q0j4TwGTfTLL1byctY955HhpQd25GUvAu72zbSg1PrkLT7NcF1h3ibYQ2p1nib3iaXt2X2Y1M2nVqM7tQr0yXw/132",
      nickName: "小路"
    }
  },
  {
    _id: "topic_002",
    date: new Date(Date.now() - 10 * 60 * 60 * 1000),
    content: "和室友闹了一点小矛盾，明明不是多大的事，但心里一直堵得慌，不知道该怎么开口缓和关系。",
    images: [],
    user: {
      avatarUrl: "https://thirdwx.qlogo.cn/mmopen/vi_32/Q0j4TwGTfTLL1byctY955HhpQd25GUvAu72zbSg1PrkLT7NcF1h3ibYQ2p1nib3iaXt2X2Y1M2nVqM7tQr0yXw/132",
      nickName: "匿名用户"
    }
  },
  {
    _id: "topic_003",
    date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    content: "学习的时候很容易分心，看着一堆任务就很焦虑，越焦虑越不想动手，陷入恶性循环，好讨厌这样的自己。",
    images: ["https://images.unsplash.com/photo-1506784983877-45594efa4cbe?w=400"],
    user: {
      avatarUrl: "https://thirdwx.qlogo.cn/mmopen/vi_32/Q0j4TwGTfTLL1byctY955HhpQd25GUvAu72zbSg1PrkLT7NcF1h3ibYQ2p1nib3iaXt2X2Y1M2nVqM7tQr0yXw/132",
      nickName: "匿名用户"
    }
  },
  {
    _id: "topic_004",
    date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    content: "有时候会怀疑努力的意义，付出了很多，但好像看不到回报，很迷茫，不知道未来的方向在哪。",
    images: [],
    user: {
      avatarUrl: "https://thirdwx.qlogo.cn/mmopen/vi_32/Q0j4TwGTfTLL1byctY955HhpQd25GUvAu72zbSg1PrkLT7NcF1h3ibYQ2p1nib3iaXt2X2Y1M2nVqM7tQr0yXw/132",
      nickName: "匿名用户"
    }
  },
  {
    _id: "topic_005",
    date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    content: "今天试着放下手机好好休息了一下，才发现不用一直紧绷着也没关系，希望以后可以学会和自己和解。",
    images: ["https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400", "https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=400"],
    user: {
      avatarUrl: "https://thirdwx.qlogo.cn/mmopen/vi_32/Q0j4TwGTfTLL1byctY955HhpQd25GUvAu72zbSg1PrkLT7NcF1h3ibYQ2p1nib3iaXt2X2Y1M2nVqM7tQr0yXw/132",
      nickName: "小禾"
    }
  },
  {
    _id: "topic_006",
    date: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    content: "很在意别人对我的看法，总是不自觉内耗，明明没有做错什么，还是会反复回想自己说过的话。",
    images: [],
    user: {
      avatarUrl: "https://thirdwx.qlogo.cn/mmopen/vi_32/Q0j4TwGTfTLL1byctY955HhpQd25GUvAu72zbSg1PrkLT7NcF1h3ibYQ2p1nib3iaXt2X2Y1M2nVqM7tQr0yXw/132",
      nickName: "小禾"
    }
  }
]

Page({
  data: {
    topics: [],
    loading: true,
    pagination: createPaginationState(5)
  },

  onLoad() {
    this.loadTopics(true)
  },

  getOpenId() {
    if (app.globalData.openid) {
      return Promise.resolve(app.globalData.openid)
    }
    return new Promise((resolve) => {
      resolve("mock_openid_001")
    })
  },

  normalizeTopics(list = []) {
    return list.map((item) => ({
      ...item,
      displayDate: formatRelativeTime(item.date),
      user: item.user || {},
      images: item.images || []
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

    this.setData({
      loading: isRefresh,
      pagination: nextPagination
    })

    setTimeout(() => {
      const normalized = this.normalizeTopics(MOCK_TOPICS)
      const topics = mergePageItems(this.data.topics, normalized, isRefresh)
      const pagination = resolvePaginationState(nextPagination, normalized.length, isRefresh)
      this.setData({
        topics,
        loading: false,
        pagination
      })
    }, 500)

    /* ========== 原真实数据库代码，注释 ==========
    const { skip, limit } = getPaginationQuery(nextPagination)

    this.getOpenId()
      .then((openid) => db.collection('topic')
        .where({ _openid: openid })
        .orderBy('date', 'desc')
        .skip(skip)
        .limit(limit)
        .get())
      .then((res) => {
        const normalized = this.normalizeTopics(res.data || [])
        const topics = mergePageItems(this.data.topics, normalized, isRefresh)
        const pagination = resolvePaginationState(nextPagination, normalized.length, isRefresh)
        this.setData({
          topics,
          loading: false,
          pagination
        })
      })
      .catch((e) => {
        console.error(e)
        this.setData({
          loading: false,
          pagination: {
            ...nextPagination,
            loading: false,
            initialized: true
          }
        })
      })
      .finally(() => {
        wx.hideNavigationBarLoading()
        wx.stopPullDownRefresh()
      })
    */
  },

  onItemClick(event) {
    const id = event.currentTarget.dataset.topicid
    wx.navigateTo({
      url: `/pages/tree-hole/holeDetail/holeDetail?id=${id}`
    })
  },

  onTopicManage(event) {
    const topicId = event.currentTarget.dataset.topicId || event.currentTarget.dataset.topicid
    if (!topicId) return
    wx.showActionSheet({
      itemList: ['编辑帖子', '删除帖子'],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.navigateTo({
            url: `/pages/tree-hole/publish/publish?topicId=${topicId}`
          })
          return
        }
        this.confirmDeleteTopic(topicId)
      }
    })
  },

  confirmDeleteTopic(topicId) {
    wx.showModal({
      title: '删除帖子',
      content: '删除后会同步移除这条帖子下的评论，且无法恢复。',
      success: (res) => {
        if (!res.confirm) return
        this.deleteTopic(topicId)
      }
    })
  },

  deleteTopic(topicId) {
    wx.cloud.callFunction({
      name: 'delete_topic',
      data: { topicId },
      success: (res) => {
        if (res.result?.code !== 200) {
          wx.showToast({ title: res.result?.message || '删除失败', icon: 'none' })
          return
        }
        wx.showToast({ title: '已删除', icon: 'success' })
        this.loadTopics(true)
      },
      fail: (err) => {
        wx.showToast({ title: err?.result?.message || '删除失败', icon: 'none' })
      }
    })
  },

  onPullDownRefresh() {
    wx.showNavigationBarLoading()
    this.loadTopics(true)
  },

  onReachBottom() {
    this.loadTopics(false)
  }
})
