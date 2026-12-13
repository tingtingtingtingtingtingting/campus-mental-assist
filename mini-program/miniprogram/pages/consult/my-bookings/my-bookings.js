// const db = wx.cloud.database()
// const _ = db.command

// ========== 模拟3条预约数据 ==========
const MOCK_APPOINTMENTS = [
  {
    _id: "mock_001",
    topicBrief: "学业压力与情绪疏导",
    consultantName: "李老师",
    consultantId: "c001",
    studentName: "路美美",
    preferDate: "2026-10-28",
    timeSlot: "14:00-15:00",
    phone: "13800138000",
    consultMode: "online",
    status: "pending",
    createdAt: new Date("2026-10-25")
  },
  {
    _id: "mock_002",
    topicBrief: "人际交往困扰咨询",
    consultantName: "张老师",
    consultantId: "c002",
    studentName: "路美美",
    preferDate: "2026-10-08",
    timeSlot: "09:00-10:00",
    phone: "13800138000",
    consultMode: "offline",
    status: "confirmed",
    createdAt: new Date("2026-10-24")
  },
  {
    _id: "mock_003",
    topicBrief: "考前焦虑调节",
    consultantName: "王老师",
    consultantId: "c003",
    studentName: "小路",
    preferDate: "2026-10-22",
    timeSlot: "16:00-17:00",
    phone: "13800138000",
    consultMode: "online",
    status: "done",
    createdAt: new Date("2026-10-20")
  }
]
// 模拟已有的评分记录（对应第三条done的预约）
const MOCK_RATING_MAP = {
  mock_003: {
    bookingId: "mock_003",
    consultantId: "c003",
    consultantName: "路美美",
    stars: 4,
    comment: "咨询师很耐心，对我的焦虑缓解帮助很大。",
    starsText: "⭐⭐⭐⭐"
  }
}

Page({
  data: {
    list: [],
    loading: true,
    ratingItems: {}
  },

  onShow() {
    this.load()
  },

  onPullDownRefresh() {
    this.load()
    wx.stopPullDownRefresh()
  },

  load() {
    const that = this
    that.setData({ loading: true, list: [] })

    // ========= 模拟分支（预览用） =========
    let rows = MOCK_APPOINTMENTS.map((row) => {
      const statusTextMap = {
        done: "已完成",
        confirmed: "已确认",
        cancelled: "已取消",
        pending: "待确认"
      }
      return {
        ...row,
        statusText: statusTextMap[row.status] || "未知",
        canCancel: row.status === "pending" || row.status === "confirmed",
        canRate: row.status === "done"
      }
    })

    // 注入模拟评分
    rows = rows.map(item => {
      const rated = MOCK_RATING_MAP[item._id]
      return {
        ...item,
        canRate: item.status === "done" && !rated,
        rating: rated || null
      }
    })

    that.setData({
      list: rows,
      loading: false
    })
    return

    // ========= 原生数据库代码，暂时注释 =========
    /*
    wx.cloud.callFunction({
      name: 'login',
      success(openRes) {
        const openid = openRes.result?.openid || openRes.result?.openId || ''
        if (!openid) {
          console.error('[我的预约] 无法获取 openid')
          that.setData({ loading: false })
          wx.showToast({ title: '无法获取身份', icon: 'none' })
          return
        }
        db.collection('appointments')
          .where({ openid: openid })
          .orderBy('createdAt', 'desc')
          .limit(50)
          .get({
            success(res) {
              const rows = (res.data || []).map((row) => ({
                ...row,
                statusText:
                  row.status === 'done'
                    ? '已完成'
                    : row.status === 'confirmed'
                      ? '已确认'
                      : row.status === 'cancelled'
                        ? '已取消'
                        : row.status === 'pending'
                          ? '待确认'
                          : row.status || '未知',
                canCancel: row.status === 'pending' || row.status === 'confirmed',
                canRate: row.status === 'done'
              }))
              that.setData({ list: rows, loading: false })
              that.loadRatings(rows)
            },
            fail(err) {
              console.error('[我的预约] 查询失败:', err)
              that.setData({ loading: false })
              wx.showToast({ title: '读取失败', icon: 'none' })
            }
          })
      },
      fail(err) {
        console.error('[我的预约] 获取 openid 失败:', err)
        that.setData({ loading: false })
        wx.showToast({ title: '身份校验失败', icon: 'none' })
      }
    })
    */
  },

  // 加载已评分记录（mock模式下不再走数据库，保留函数方便后续切回真实接口）
  loadRatings(rows) {
    /*
    if (!rows || rows.length === 0) return
    const that = this
    const doneItems = rows.filter(item => item.status === 'done')
    if (doneItems.length === 0) return
    db.collection('consult_ratings')
      .where({
        bookingId: _.in(doneItems.map(item => item._id))
      })
      .get({
        success(res) {
          const ratedMap = {}
          ;(res.data || []).forEach(rating => {
            ratedMap[rating.bookingId] = rating
          })
          const list = that.data.list.map(item => ({
            ...item,
            canRate: item.status === 'done' && !ratedMap[item._id],
            rating: ratedMap[item._id] ? {
              ...ratedMap[item._id],
              starsText: '⭐'.repeat(ratedMap[item._id].stars)
            } : null
          }))
          that.setData({ list })
        },
        fail(err) {
          console.error('[评分] 加载失败:', err)
        }
      })
    */
  },

  // 取消预约
  cancelBooking(e) {
    const id = e.currentTarget.dataset.id
    const that = this
    wx.showModal({
      title: '取消预约',
      content: '确定要取消这个预约吗？',
      confirmText: '确定取消',
      cancelText: '保留',
      success(res) {
        if (res.confirm) {
          wx.showLoading({ title: '处理中...', mask: true })
          // mock模式只弹窗提示，不操作数据库
          setTimeout(() => {
            wx.hideLoading()
            wx.showToast({ title: '已取消预约（模拟）', icon: 'success' })
          }, 600)

          /* 真实数据库逻辑
          db.collection('appointments')
            .doc(id)
            .update({
              data: {
                status: 'cancelled',
                cancelTime: db.serverDate()
              },
              success: () => {
                wx.hideLoading()
                wx.showToast({ title: '已取消预约', icon: 'success' })
                that.load()
              },
              fail: (err) => {
                wx.hideLoading()
                console.error('[取消预约] 失败:', err)
                wx.showToast({ title: '取消失败，请重试', icon: 'none' })
              }
            })
          */
        }
      }
    })
  },

  // 查看预约详情
  viewDetail(e) {
    const item = e.currentTarget.dataset.item
    const consultantInfo = item.consultantName
      ? `${item.consultantName}${item.consultantTitle ? '（' + item.consultantTitle + '）' : ''}`
      : '待分配'

    wx.showModal({
      title: '预约详情',
      content: `学生姓名：${item.studentName || '未知'}\n咨询师：${consultantInfo}\n日期：${item.preferDate || '待定'}\n时段：${item.timeSlot || '待定'}\n咨询方式：${item.consultMode === 'online' ? '在线咨询' : '线下咨询'}\n状态：${item.statusText}`,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  // 重新预约
  reBook() {
    wx.navigateTo({ url: '/pages/consult/consult' })
  },

  // 打开评分弹窗
  openRating(e) {
    const item = e.currentTarget.dataset.item
    const that = this
    wx.showModal({
      title: '服务评价',
      editable: true,
      placeholderText: '请输入您的评价（选填）',
      success(res) {
        if (res.confirm) {
          that.showStarRating(item, res.content || '')
        }
      }
    })
  },

  // 显示星级评分
  showStarRating(item, comment) {
    const that = this
    wx.showActionSheet({
      itemList: ['⭐⭐⭐⭐⭐ 非常满意', '⭐⭐⭐⭐ 满意', '⭐⭐⭐ 一般', '⭐⭐ 不满意', '⭐ 很差'],
      success(res) {
        const stars = 5 - res.tapIndex
        that.submitRating(item, stars, comment)
      }
    })
  },

  // 提交评分
  submitRating(item, stars, comment) {
    const that = this
    wx.showLoading({ title: '提交中...', mask: true })
    // mock 提交评分，只做提示，不入库
    setTimeout(() => {
      wx.hideLoading()
      wx.showToast({ title: '感谢您的评价（模拟）', icon: 'success' })
      that.load()
    }, 600)

    /* 真实数据库逻辑
    db.collection('consult_ratings')
      .add({
        data: {
          bookingId: item._id,
          consultantId: item.consultantId || '',
          consultantName: item.consultantName || '',
          stars: stars,
          comment: comment || '',
          createdAt: db.serverDate()
        },
        success: () => {
          wx.hideLoading()
          wx.showToast({ title: '感谢您的评价', icon: 'success' })
          that.load()
        },
        fail: (err) => {
          wx.hideLoading()
          console.error('[评分] 提交失败:', err)
          wx.showToast({ title: '评价提交失败', icon: 'none' })
        }
      })
    */
  },

  // 查看评分详情
  viewRating(e) {
    const item = e.currentTarget.dataset.item
    if (!item.rating) return
    const starsText = item.rating.starsText || '⭐'.repeat(item.rating.stars)
    wx.showModal({
      title: '您的评价',
      content: `${starsText}\n\n${item.rating.comment || '暂无评价内容'}`,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  // 阻止冒泡
  stopPropagation() {}
})
