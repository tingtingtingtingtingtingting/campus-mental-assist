const bookingData = require('../../../utils/consultationData')
Page({
  data: { list: [], loading: true, selectedDetail: null, page: 0, hasMore: true },
  onLoad(options) { this.initialDetail=options.id || '' },
  async onShow() { await this.load(true); if(this.initialDetail){const id=this.initialDetail;this.initialDetail='';await this.openDetail(id)} },
  onPullDownRefresh() { this.load(true) },
  onReachBottom() { if (this.data.hasMore && !this.data.selectedDetail) this.load(false) },
  async load(refresh = true) {
    if (!refresh && this.data.loading) return
    const page = refresh ? 1 : this.data.page + 1
    this.setData({ loading: true })
    try {
      const result = await bookingData.listBookings(page, 20)
      this.setData({ list: refresh ? result.items : [...this.data.list, ...result.items], page, hasMore: page * 20 < result.total })
      if (this.data.selectedDetail) await this.openDetail(this.data.selectedDetail.id)
    } catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
    finally { this.setData({ loading: false }); wx.stopPullDownRefresh() }
  },
  async openDetail(id) {
    try { this.setData({ selectedDetail: await bookingData.bookingDetail(id) }) }
    catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
  },
  viewDetail(event) { this.openDetail(event.currentTarget.dataset.item.id) },
  closeDetail() { this.setData({ selectedDetail: null }) },
  item(id) { return this.data.selectedDetail?.id === id ? this.data.selectedDetail : this.data.list.find(row => row.id === id) },
  async perform(operation) {
    if (this.operating) return
    this.operating = true
    try { await operation(); await this.load(true) }
    catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
    finally { this.operating = false }
  },
  cancelBooking(event) {
    const id = event.currentTarget.dataset.id
    wx.showModal({ title: '取消预约', content: '确定取消本次预约？', success: ({ confirm }) => {
      if (confirm) this.perform(() => bookingData.cancelBooking(id, this.item(id).version))
    } })
  },
  reBook() { wx.navigateTo({ url: '/pages/consult/consult' }) },
  openRating(event) {
    const item = event.currentTarget.dataset.item
    wx.showModal({ title: '服务评价', editable: true, placeholderText: '填写评价（选填）', success: ({ confirm, content }) => {
      if (!confirm) return
      wx.showActionSheet({ itemList: ['★★★★★ 非常满意','★★★★ 满意','★★★ 一般','★★ 不满意','★ 很差'],
        success: ({ tapIndex }) => this.perform(() => bookingData.rateBooking(item.id, 5 - tapIndex, content || '')) })
    } })
  },
  viewRating(event) {
    const rating = event.currentTarget.dataset.item.rating
    if (rating) wx.showModal({ title: '您的评价', content: rating.starsText + '\n' + (rating.comment || '暂无评价文字'), showCancel: false })
  },
  respondReschedule(event) {
    const { id, accept } = event.currentTarget.dataset
    const item = this.item(id)
    if (!item?.proposal) { this.openDetail(id); return }
    this.perform(() => bookingData.respondReschedule(id, item.version, item.proposal.id, accept === 'yes'))
  },
  revoke(event) {
    const artifact = this.data.selectedDetail.sharedArtifacts.find(row => row.consentId === event.currentTarget.dataset.id)
    if (!artifact) return
    wx.showModal({ title: '撤回小结授权', content: '撤回后老师将无法继续查看该小结正文。', success: ({ confirm }) => {
      if (confirm) this.perform(() => bookingData.revokeConsent(artifact.consentId, artifact.consentVersion))
    } })
  },
  stopPropagation() {}
})
