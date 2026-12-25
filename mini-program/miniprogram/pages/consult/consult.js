const auth = require('../../utils/auth')
const { getSelectedIds, setSelectedIds } = require('../../utils/sessionSummaries')
const bookingData = require('../../utils/consultationData')

Page({
  data: {
    topicBrief: '', expectation: '', notes: '', preferDate: '', phone: '', studentName: '',
    slots: [], dates: [], selectedSlot: null, submitting: false, consultants: [],
    selectedConsultant: null, loadingConsultants: false, selectedSummaries: [], selectedCount: 0
  },
  async onLoad(options = {}) {
    setSelectedIds([])
    const profile = auth.getSession()?.profile || {}
    this.setData({ studentName: profile.name || '' })
    await this.loadConsultants()
    if (!options.teacherId || this.data.selectedConsultant) return
    const teacher = this.data.consultants.find(item => item.id === options.teacherId)
    if (teacher) {
      this.setData({ selectedConsultant: teacher })
      const loaded = await this.loadSlots(teacher.id)
      if (!loaded || this.data.selectedConsultant?.id !== teacher.id) return
      if (!options.slotId) {
        this.setData({ preferDate: this.data.dates[0] || '' })
        return
      }
      const slot = this.data.slots.find(item => item.id === options.slotId)
      if (slot) {
        this.setData({ selectedSlot: slot, preferDate: slot.date })
        return
      }
    }
    wx.showToast({ title: teacher ? '该时段已不可预约，请重新选择' : '该老师暂不可预约', icon: 'none' })
  },
  async onShow() {
    const returning = this.shown
    this.shown = true
    try {
      const selected = new Set(getSelectedIds())
      const list = selected.size ? await bookingData.listSummaries() : []
      const selectedSummaries = list.filter(item => selected.has(item.id))
      this.setData({ selectedSummaries, selectedCount: selectedSummaries.length })
      if (returning && this.data.selectedConsultant) await this.loadSlots(this.data.selectedConsultant.id, true)
    } catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
  },
  async loadConsultants() {
    this.setData({ loadingConsultants: true })
    try { this.setData({ consultants: await bookingData.listTeachers() }) }
    catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
    finally { this.setData({ loadingConsultants: false }) }
  },
  async loadSlots(id, preserve = false) {
    const sequence = (this.slotSequence || 0) + 1
    this.slotSequence = sequence
    try {
      const slots = await bookingData.availableSlots(id)
      if (sequence !== this.slotSequence || this.data.selectedConsultant?.id !== id) return
      const dates = [...new Set(slots.map(item => item.date))]
      const selectedSlot = preserve ? slots.find(item => item.id === this.data.selectedSlot?.id) || null : null
      this.setData({
        slots, dates, selectedSlot,
        preferDate: preserve && dates.includes(this.data.preferDate) ? this.data.preferDate : ''
      })
      return true
    } catch (error) {
      if (sequence === this.slotSequence) {
        this.setData({ slots: [], dates: [], selectedSlot: null })
        wx.showToast({ title: error.message, icon: 'none' })
      }
    }
  },
  selectConsultant(event) {
    const consultant = event.currentTarget.dataset.consultant
    if (!consultant || this.data.submitting) return
    this.setData({ selectedConsultant: consultant, slots: [], dates: [], preferDate: '', selectedSlot: null })
    this.loadSlots(consultant.id)
  },
  clearConsultant() { this.slotSequence = (this.slotSequence || 0) + 1; this.setData({ selectedConsultant: null, slots: [], dates: [], preferDate: '', selectedSlot: null }) },
  onBrief(event) { this.setData({ topicBrief: event.detail.value }) },
  onExpectation(event) { this.setData({ expectation: event.detail.value }) },
  onNotes(event) { this.setData({ notes: event.detail.value }) },
  onPhone(event) { this.setData({ phone: event.detail.value }) },
  onStudentName(event) { this.setData({ studentName: event.detail.value }) },
  onDate(event) { this.setData({ preferDate: this.data.dates[Number(event.detail.value)], selectedSlot: null }) },
  selectSlot(event) {
    const selectedSlot = this.data.slots.find(item => item.id === event.currentTarget.dataset.id)
    if (selectedSlot) this.setData({ selectedSlot })
  },
  chooseSummaries() { wx.navigateTo({ url: '/pages/mine/records/summaries/summaries?mode=select' }) },
  async previewSummary(event) {
    try {
      const item = await bookingData.summaryDetail(event.currentTarget.dataset.id)
      wx.showModal({ title: item.title, content: item.text, showCancel: false })
    } catch (error) { wx.showToast({ title: error.message, icon: 'none' }) }
  },
  removeSummary(event) {
    const selectedSummaries = this.data.selectedSummaries.filter(item => item.id !== event.currentTarget.dataset.id)
    setSelectedIds(selectedSummaries.map(item => item.id))
    this.setData({ selectedSummaries, selectedCount: selectedSummaries.length })
  },
  submitBooking() {
    if (this.data.submitting) return
    const { selectedConsultant, selectedSlot } = this.data
    const input = { slotId: selectedSlot?.id, contactName: this.data.studentName.trim(), contactPhone: this.data.phone.trim(),
      topic: this.data.topicBrief.trim(), expectation: this.data.expectation.trim(), notes: this.data.notes.trim(), summaries: this.data.selectedSummaries }
    if (!selectedConsultant || !selectedSlot || !input.contactName || !input.topic) {
      wx.showToast({ title: '请选择老师、时段并填写预约信息', icon: 'none' }); return
    }
    if (input.contactPhone && !/^1\d{10}$/.test(input.contactPhone)) {
      wx.showToast({ title: '手机号格式不正确', icon: 'none' }); return
    }
    this.setData({ submitting: true })
    wx.showModal({
      title: '确认预约', content: selectedConsultant.name + '\n' + selectedSlot.label + '\n' + selectedSlot.location + '\n授权小结：' + this.data.selectedCount + ' 份',
      confirmText: '提交预约', success: async ({ confirm }) => {
        if (!confirm) { this.setData({ submitting: false }); return }
        try {
          const fingerprint = JSON.stringify(input)
          if (this.requestFingerprint !== fingerprint) {
            this.requestFingerprint = fingerprint
            this.requestKey = 'booking_' + Date.now() + '_' + Math.random().toString(36).slice(2)
          }
          await bookingData.createBooking(input, this.requestKey)
          setSelectedIds([])
          this.requestFingerprint = null
          this.setData({ selectedSlot: null, selectedSummaries: [], selectedCount: 0, topicBrief: '', expectation: '', notes: '', preferDate: '' })
          await this.loadSlots(selectedConsultant.id)
          wx.navigateTo({ url: '/pages/consult/my-bookings/my-bookings' })
        } catch (error) { wx.showToast({ title: error.message, icon: 'none' }); await this.loadSlots(selectedConsultant.id, true) }
        finally { this.setData({ submitting: false }) }
      },
      fail: () => this.setData({ submitting: false })
    })
  },
  openEmergency() { wx.navigateTo({ url: '/pages/consult/emergency/emergency' }) }
})
