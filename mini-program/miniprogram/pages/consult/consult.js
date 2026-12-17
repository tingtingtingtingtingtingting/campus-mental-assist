const {
  listSummaries,
  getSelectedIds,
  setSelectedIds,
} = require('../../utils/sessionSummaries')
const bookingData = require('../../utils/consultationData')

Page({
  data: {
    topicBrief: '',
    preferDate: '',
    phone: '',
    studentName: '',
    slots: [],
    dates: [],
    selectedSlot: null,
    submitting: false,
    // 咨询师列表
    consultants: [],
    // 选中的咨询师
    selectedConsultant: null,
    // 咨询师加载状态
    loadingConsultants: false,
    selectedSummaries: [],
    selectedCount: 0,
  },

  onLoad() {
    setSelectedIds([])
    this.loadConsultants()
  },

  onShow() {
    const selected = new Set(getSelectedIds())
    const selectedSummaries = listSummaries().filter((item) =>
      selected.has(item.id),
    )
    this.setData({ selectedSummaries, selectedCount: selectedSummaries.length })
    if (this.data.selectedConsultant) {
      const slots = bookingData.availableSlots(this.data.selectedConsultant.id)
      const dates = [...new Set(slots.map((item) => item.date))]
      const selectedSlot =
        slots.find((item) => item.id === this.data.selectedSlot?.id) || null
      this.setData({
        slots,
        dates,
        selectedSlot,
        preferDate: dates.includes(this.data.preferDate)
          ? this.data.preferDate
          : '',
      })
    }
  },

  // 静态原型使用演示咨询师，后续改由 Java API 提供。
  loadConsultants() {
    this.setData({
      consultants: this.getDefaultConsultants(),
      loadingConsultants: false,
    })
  },

  // 默认咨询师数据
  getDefaultConsultants() {
    return [
      {
        id: 'tea_001',
        name: '张老师',
        title: '国家二级心理咨询师',
        avatar: '/images/icons/avatar.png',
        tags: ['情绪管理', '人际关系'],
        experience: 8,
        sessions: 1200,
        rating: 4.9,
        specialty: '擅长青少年情绪管理、人际关系调适与心理疏导',
      },
      {
        id: 'tea_002',
        name: '李老师',
        title: '心理学硕士',
        avatar: '/images/icons/avatar.png',
        tags: ['学业压力', '考试焦虑'],
        experience: 5,
        sessions: 800,
        rating: 4.8,
        specialty: '专注学业压力疏导、考试焦虑缓解与职业规划指导',
      },
      {
        id: 'tea_003',
        name: '王老师',
        title: '资深心理咨询师',
        avatar: '/images/icons/avatar.png',
        tags: ['家庭关系', '自我成长'],
        experience: 12,
        sessions: 2000,
        rating: 4.9,
        specialty: '深耕恋爱心理、家庭关系与个人成长领域',
      },
    ]
  },

  // 选择咨询师（从列表选择）
  selectConsultant(e) {
    const consultant = e.currentTarget.dataset.consultant
    if (!consultant) return

    const slots = bookingData.availableSlots(consultant.id)
    const dates = [...new Set(slots.map((item) => item.date))]
    this.setData({
      selectedConsultant: consultant,
      slots,
      dates,
      preferDate: '',
      selectedSlot: null,
    })

    wx.showModal({
      title: '已选择咨询师',
      content: `您已选择 ${consultant.name}，请填写下方预约表单`,
      showCancel: false,
      confirmText: '知道了',
    })
  },

  // 清除选择的咨询师
  clearConsultant() {
    this.setData({
      selectedConsultant: null,
      slots: [],
      dates: [],
      preferDate: '',
      selectedSlot: null,
    })
  },

  onBrief(e) {
    this.setData({ topicBrief: e.detail.value })
  },

  onPhone(e) {
    this.setData({ phone: e.detail.value })
  },

  onStudentName(e) {
    this.setData({ studentName: e.detail.value })
  },

  onDate(e) {
    this.setData({
      preferDate: this.data.dates[Number(e.detail.value)],
      selectedSlot: null,
    })
  },

  selectSlot(e) {
    const selectedSlot = this.data.slots.find(
      (item) => item.id === e.currentTarget.dataset.id,
    )
    if (selectedSlot) this.setData({ selectedSlot })
  },

  submitBooking() {
    this._doSubmitBooking()
  },

  chooseSummaries() {
    wx.navigateTo({
      url: '/pages/mine/records/summaries/summaries?mode=select',
    })
  },

  previewSummary(e) {
    const summary = this.data.selectedSummaries.find(
      (item) => item.id === e.currentTarget.dataset.id,
    )
    if (!summary) return
    wx.showModal({
      title: summary.title,
      content: summary.text,
      showCancel: false,
      confirmText: '知道了',
    })
  },

  removeSummary(e) {
    const id = e.currentTarget.dataset.id
    const selectedSummaries = this.data.selectedSummaries.filter(
      (item) => item.id !== id,
    )
    setSelectedIds(selectedSummaries.map((item) => item.id))
    this.setData({ selectedSummaries, selectedCount: selectedSummaries.length })
  },

  _doSubmitBooking() {
    if (this.data.submitting) return
    const { selectedConsultant, selectedSlot } = this.data
    const topic = this.data.topicBrief.trim()
    const contactName = this.data.studentName.trim()
    const contactPhone = this.data.phone.trim()
    if (!selectedConsultant || !selectedSlot || !contactName || !topic) {
      wx.showToast({ title: '请选择老师、时段并填写预约信息', icon: 'none' })
      return
    }
    if (contactPhone && !/^1\d{10}$/.test(contactPhone)) {
      wx.showToast({ title: '手机号格式不正确', icon: 'none' })
      return
    }
    this.setData({ submitting: true })
    wx.showModal({
      title: '确认预约',
      content: `${selectedConsultant.name}\n${selectedSlot.label}\n${selectedSlot.location}\n授权小结：${this.data.selectedCount} 份`,
      confirmText: '提交预约',
      success: ({ confirm }) => {
        if (!confirm) return
        try {
          bookingData.createBooking({
            slotId: selectedSlot.id,
            teacherId: selectedConsultant.id,
            contactName,
            contactPhone,
            topic,
            summaries: this.data.selectedSummaries,
          })
          setSelectedIds([])
          const slots = bookingData.availableSlots(selectedConsultant.id)
          this.setData({
            selectedSlot: null,
            selectedSummaries: [],
            selectedCount: 0,
            topicBrief: '',
            preferDate: '',
            slots,
            dates: [...new Set(slots.map((item) => item.date))],
          })
          wx.navigateTo({ url: '/pages/consult/my-bookings/my-bookings' })
        } catch (error) {
          wx.showToast({ title: error.message, icon: 'none' })
        }
      },
      complete: () => this.setData({ submitting: false }),
    })
  },

  openEmergency() {
    wx.navigateTo({ url: '/pages/consult/emergency/emergency' })
  },
})
