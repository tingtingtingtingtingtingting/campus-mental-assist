const auth = require('./auth')
const content = require('./content')
const { businessDate } = require('./assessmentContract')
const statusLabels = {
  PENDING: '待教师确认', CONFIRMED: '已确认', RESCHEDULE_PROPOSED: '待确认改约',
  COMPLETED: '已完成', CANCELLED: '已取消', DECLINED: '已拒绝', NO_SHOW: '未到场',
}
const actions = {
  SUBMIT: '提交预约', CONFIRM: '教师确认', DECLINE: '教师拒绝', CANCEL: '取消预约',
  PROPOSE_RESCHEDULE: '教师提出改约', ACCEPT_RESCHEDULE: '接受改约', REJECT_RESCHEDULE: '拒绝改约',
  RESCHEDULE_EXPIRED: '改约超时', CONFIRMATION_EXPIRED: '预约确认超时', COMPLETE: '完成咨询', NO_SHOW: '未到场', RATE: '学生评价',
}
function dateTime(value) { return value ? new Date(new Date(value).getTime() + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ') : '' }
function timeLabel(item) { return item?.startAt ? dateTime(item.startAt) + '–' + dateTime(item.endAt).slice(11) : '' }
async function all(path, filters = {}) {
  const items = []
  for (let page = 1; ; page += 1) {
    const result = await content.query(path, { ...filters, page, pageSize: 100 })
    items.push(...result.items)
    if (items.length >= result.total || !result.items.length) return items
  }
}
async function listTeachers() {
  const teachers = await all('/teachers')
  return Promise.all(teachers.map(async item => ({
    ...item, tags: item.specialties || [], avatar: await content.media(item.avatarMediaId, '/images/icons/avatar.png'),
    experience: item.experienceYears, sessions: item.completedBookingCount,
    rating: item.ratingAverage == null ? '暂无评价' : Number(item.ratingAverage).toFixed(1),
    specialty: item.introduction || ''
  })))
}
async function availableSlots(teacherId) {
  const result = await content.query('/teachers/' + encodeURIComponent(teacherId) + '/slots', {
    from: businessDate(new Date()), to: businessDate(Date.now() + 60 * 86400000)
  })
  return result.items.map(item => ({ ...item, date: businessDate(item.startAt), label: timeLabel(item) }))
}
function bookingView(item) {
  const proposal = item.rescheduleProposal
  return {
    ...item, teacherName: item.teacher?.name || '', dateTime: timeLabel(item), statusText: statusLabels[item.status] || item.status,
    preparation: item.preparation || { topic: item.topic || '' }, sharedArtifacts: item.sharedArtifacts || [],
    history: (item.history || []).map(event => ({ ...event, label: actions[event.action] || statusLabels[event.toStatus], timeText: dateTime(event.createdAt) })),
    canCancel: Boolean(item.canCancel), proposal: proposal ? { ...proposal, dateTime: timeLabel(proposal), expiresText: dateTime(proposal.expiresAt) } : null,
    rating: item.rating ? { ...item.rating, starsText: '★'.repeat(item.rating.stars) } : null
  }
}
async function createBooking(input, key) {
  const result = await auth.request('/me/bookings', {
    method: 'POST', header: { 'Idempotency-Key': key },
    data: { slotId: input.slotId, contactName: input.contactName, contactPhone: input.contactPhone || null,
      preparation: { topic: input.topic, expectation: input.expectation || null, notes: input.notes || null },
      sharedArtifacts: { summaryIds: input.summaries.map(item => item.id) } }
  })
  return bookingView(result)
}
async function listBookings(page = 1, pageSize = 20) {
  const result = await content.query('/me/bookings', { page, pageSize })
  return { ...result, items: result.items.map(bookingView) }
}
async function bookingDetail(id) { return bookingView(await content.request('/me/bookings/' + id)) }
async function cancelBooking(id, version) { return content.request('/me/bookings/' + id + '/cancel', 'POST', { version }) }
async function rateBooking(id, stars, comment) { return content.request('/me/bookings/' + id + '/rating', 'POST', { stars, comment: comment || null }) }
async function respondReschedule(id, version, proposalId, accept) {
  return content.request('/me/bookings/' + id + '/reschedule-response', 'POST', { version, proposalId, accept })
}
async function listSummaries() {
  const rows = await all('/me/ai-summaries')
  return rows.map(item => ({ ...item, dateText: dateTime(item.createdAt), labels: item.emotionLabels, count: item.messageCount }))
}
async function summaryDetail(id) { return content.request('/me/ai-summaries/' + id) }
function deleteSummary(id) {
  return content.request('/me/ai-summaries/' + encodeURIComponent(id), 'DELETE')
}
async function revokeConsent(id, version) {
  return content.request('/me/sharing-consents/' + id + '/revoke', 'POST', { version })
}

module.exports = { listTeachers, availableSlots, createBooking, listBookings, bookingDetail, cancelBooking, rateBooking,
  respondReschedule, listSummaries, summaryDetail, deleteSummary, revokeConsent }
