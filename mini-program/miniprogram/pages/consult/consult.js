const SUMMARY_KEY = 'demo_ai_consult_summary'

Page({
  data: {
    consultMode: 'online',
    topicBrief: '',
    preferDate: '',
    phone: '',
    studentName: '',
    slots: ['上午', '下午', '晚上'],
    slotIndex: 0,
    // 咨询师列表
    consultants: [],
    // 选中的咨询师
    selectedConsultant: null,
    // 咨询师加载状态
    loadingConsultants: false,
    sessionSummary: null,
    shareSummary: false
  },

  onLoad() {
    const d = new Date()
    const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    this.setData({ preferDate: s })
    this.loadConsultants()
  },

  onShow() {
    this.setData({ sessionSummary: wx.getStorageSync(SUMMARY_KEY) || null, shareSummary: false })
  },

  // 静态原型使用演示咨询师，后续改由 Java API 提供。
  loadConsultants() {
    this.setData({ consultants: this.getDefaultConsultants(), loadingConsultants: false })
  },

  // 默认咨询师数据
  getDefaultConsultants() {
    return [
      {
        id: 'ct_001',
        name: '张老师',
        title: '国家二级心理咨询师',
        avatar: '/images/icons/avatar.png',
        tags: ['情绪管理', '人际关系'],
        experience: 8,
        sessions: 1200,
        rating: 4.9,
        specialty: '擅长青少年情绪管理、人际关系调适与心理疏导'
      },
      {
        id: 'ct_002',
        name: '李老师',
        title: '心理学硕士',
        avatar: '/images/icons/avatar.png',
        tags: ['学业压力', '考试焦虑'],
        experience: 5,
        sessions: 800,
        rating: 4.8,
        specialty: '专注学业压力疏导、考试焦虑缓解与职业规划指导'
      },
      {
        id: 'ct_003',
        name: '王老师',
        title: '资深心理咨询师',
        avatar: '/images/icons/avatar.png',
        tags: ['家庭关系', '自我成长'],
        experience: 12,
        sessions: 2000,
        rating: 4.9,
        specialty: '深耕恋爱心理、家庭关系与个人成长领域'
      }
    ]
  },

  // 选择咨询方式
  selectMode(e) {
    const mode = e.currentTarget.dataset.mode
    this.setData({ consultMode: mode })
  },

  // 选择咨询师（从列表选择）
  selectConsultant(e) {
    const consultant = e.currentTarget.dataset.consultant
    if (!consultant) return
    
    this.setData({ selectedConsultant: consultant })
    
    wx.showModal({
      title: '已选择咨询师',
      content: `您已选择 ${consultant.name}，请填写下方预约表单`,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  // 清除选择的咨询师
  clearConsultant() {
    this.setData({ selectedConsultant: null })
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
    this.setData({ preferDate: e.detail.value })
  },

  selectSlot(e) {
    const index = Number(e.currentTarget.dataset.index)
    this.setData({ slotIndex: index })
  },

  // 查看咨询师详情
  viewConsultant(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/consult/presentation/consultant-presentation?id=${id || ''}` })
  },

  submitBooking() {
    this._doSubmitBooking()
  },

  toggleShareSummary(e) {
    this.setData({ shareSummary: !!e.detail.value })
  },

  previewSummary() {
    const summary = this.data.sessionSummary
    if (!summary) return
    wx.showModal({ title: '本次对话小结（演示）', content: summary.text, showCancel: false, confirmText: '知道了' })
  },

  _doSubmitBooking() {
    const brief = (this.data.topicBrief || '').trim()
    const studentName = (this.data.studentName || '').trim()
    const phone = (this.data.phone || '').trim()
    const preferDate = this.data.preferDate
    
    // 校验学生姓名（必填）
    if (!studentName) {
      wx.showToast({ title: '请输入学生姓名', icon: 'none' })
      return
    }
    
    // 校验咨询主题（必填）
    if (!brief) {
      wx.showToast({ title: '请填写咨询主题', icon: 'none' })
      return
    }
    
    // 校验日期（必填）
    if (!preferDate) {
      wx.showToast({ title: '请选择期望日期', icon: 'none' })
      return
    }
    
    // 校验手机号格式（如果填写了）
    if (phone && !/^1\d{10}$/.test(phone)) {
      wx.showToast({ title: '手机号格式不正确', icon: 'none' })
      return
    }
    
    wx.showModal({
      title: '预约预览 · 静态演示',
      content: `${studentName} · ${preferDate} ${this.data.slots[this.data.slotIndex]}\n${brief}\nAI 对话小结：${this.data.shareSummary && this.data.sessionSummary ? '已选择附上' : '不附上'}\n\n当前尚未接入后端，不会提交预约或分享小结。`,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  goToConsultants() {
    wx.navigateTo({ url: '/pages/consult/presentation/consultant-presentation' })
  },

  // 紧急求助
  callEmergency() {
    wx.showModal({
      title: '紧急求助',
      content: '是否拨打心理援助热线？',
      confirmText: '拨打',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          wx.makePhoneCall({
            phoneNumber: '01082951332'
          })
        }
      }
    })
  }
})
