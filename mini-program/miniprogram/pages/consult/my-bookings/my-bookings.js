const bookingData = require('../../../utils/consultationData')

Page({
  data: { list: [], loading: true },
  onShow() {
    this.load()
  },
  onPullDownRefresh() {
    this.load()
    wx.stopPullDownRefresh()
  },
  load() {
    this.setData({ list: bookingData.listBookings(), loading: false })
  },
  cancelBooking(e) {
    wx.showModal({
      title: '取消预约',
      content: '确定取消本次预约？',
      success: ({ confirm }) => {
        if (!confirm) return
        this.perform(() =>
          bookingData.cancelBooking(e.currentTarget.dataset.id),
        )
      },
    })
  },
  perform(operation) {
    try {
      operation()
      this.load()
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' })
    }
  },
  viewDetail(e) {
    const item = e.currentTarget.dataset.item
    wx.showModal({
      title: '预约详情',
      content: `${item.teacherName}\n${item.dateTime}\n地点：${item.location}\n状态：${item.statusText}\n主题：${item.preparation.topic}\n已选小结：${item.sharedArtifacts.length} 份`,
      showCancel: false,
    })
  },
  reBook() {
    wx.navigateTo({ url: '/pages/consult/consult' })
  },
  openRating(e) {
    const item = e.currentTarget.dataset.item
    wx.showModal({
      title: '服务评价',
      editable: true,
      placeholderText: '填写评价（选填）',
      success: ({ confirm, content }) => {
        if (!confirm) return
        wx.showActionSheet({
          itemList: [
            '★★★★★ 非常满意',
            '★★★★ 满意',
            '★★★ 一般',
            '★★ 不满意',
            '★ 很差',
          ],
          success: ({ tapIndex }) =>
            this.perform(() =>
              bookingData.rateBooking(item.id, 5 - tapIndex, content || ''),
            ),
        })
      },
    })
  },
  viewRating(e) {
    const rating = e.currentTarget.dataset.item.rating
    wx.showModal({
      title: '您的评价',
      content: `${rating.starsText}\n${rating.comment || '暂无评价文字'}`,
      showCancel: false,
    })
  },
  respondReschedule(e) {
    const { id, accept } = e.currentTarget.dataset
    this.perform(() => bookingData.respondReschedule(id, accept === 'yes'))
  },
  stopPropagation() {},
})
