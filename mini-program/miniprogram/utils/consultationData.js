// 本地数据适配层；接入 Java API 时替换这些读写方法。
const auth = require('./auth')
const statusLabels = {
  PENDING: '待教师确认',
  CONFIRMED: '已确认',
  RESCHEDULE_PROPOSED: '待确认改约',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  DECLINED: '已拒绝',
  NO_SHOW: '未到场',
}
const teacherNames = { tea_001: '张老师', tea_002: '李老师', tea_003: '王老师' }
const terminal = ['COMPLETED', 'CANCELLED', 'DECLINED', 'NO_SHOW']

function studentId() {
  return `local_${auth.getSession()?.account || 'student'}`
}

function day(offset) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function slot(id, teacherId, offset, start, end, location) {
  return {
    id,
    teacherId,
    startAt: `${day(offset)}T${start}:00+08:00`,
    endAt: `${day(offset)}T${end}:00+08:00`,
    location,
    status: 'OPEN',
  }
}

function slots() {
  let rows = wx.getStorageSync('consultation_slots_v17')
  if (
    !Array.isArray(rows) ||
    !rows.some((item) => Date.parse(item.startAt) > Date.now())
  ) {
    rows = [
      slot('slot_001', 'tea_001', 1, '09:00', '10:00', '心理中心 201 室'),
      slot('slot_004', 'tea_001', 2, '09:00', '10:00', '心理中心 201 室'),
      slot('slot_007', 'tea_002', 2, '10:00', '11:00', '心理中心 202 室'),
      slot('slot_008', 'tea_003', 3, '09:00', '10:00', '心理中心 203 室'),
    ]
    wx.setStorageSync('consultation_slots_v17', rows)
  }
  return rows
}

function listAllBookings() {
  const rows = wx.getStorageSync('consultation_bookings_v17')
  return Array.isArray(rows) ? rows : []
}

function saveBookings(rows) {
  wx.setStorageSync('consultation_bookings_v17', rows)
}

function timeLabel(item) {
  return `${item.startAt.slice(0, 10)} ${item.startAt.slice(11, 16)}–${item.endAt.slice(11, 16)}`
}

function availableSlots(teacherId) {
  const booked = listAllBookings().filter(
    (item) => !terminal.includes(item.status),
  )
  return slots()
    .filter(
      (item) =>
        item.teacherId === teacherId &&
        Date.parse(item.startAt) > Date.now() &&
        !booked.some(
          (booking) =>
            (booking.slotId === item.id && booking.startAt === item.startAt) ||
            (booking.proposal?.status === 'PENDING' &&
              booking.proposal.proposedSlotId === item.id &&
              booking.proposal.startAt === item.startAt),
        ),
    )
    .map((item) => ({
      ...item,
      date: item.startAt.slice(0, 10),
      label: timeLabel(item),
    }))
}

function createBooking({
  slotId,
  teacherId,
  contactName,
  contactPhone,
  topic,
  summaries,
}) {
  const selected = availableSlots(teacherId).find((item) => item.id === slotId)
  if (!selected) throw new Error('该时段已不可预约，请重新选择')
  const rows = listAllBookings()
  const owner = studentId()
  if (
    rows.some(
      (item) =>
        item.studentId === owner &&
        !terminal.includes(item.status) &&
        Date.parse(item.startAt) < Date.parse(selected.endAt) &&
        Date.parse(selected.startAt) < Date.parse(item.endAt),
    )
  )
    throw new Error('该时间已有其他预约')
  const now = new Date().toISOString()
  const id = `bkg_${Date.now()}`
  const booking = {
    id,
    studentId: owner,
    teacherId,
    slotId,
    contactName,
    contactPhone,
    preparation: { topic, expectation: '', notes: '' },
    startAt: selected.startAt,
    endAt: selected.endAt,
    location: selected.location,
    status: 'PENDING',
    createdAt: now,
    version: 1,
    sharedArtifacts: summaries.map((summary, index) => ({
      id: `${id}_artifact_${index}`,
      bookingId: id,
      summaryId: summary.id,
      summaryVersion: summary.version || 1,
      title: summary.title,
      text: summary.text,
      summaryCreatedAt: summary.createdAt
        ? new Date(summary.createdAt).toISOString()
        : now,
      createdAt: now,
      consentId: `${id}_consent_${index}`,
      consentStatus: 'ACTIVE',
    })),
    history: [{ action: '学生提交预约', createdAt: now }],
  }
  rows.unshift(booking)
  saveBookings(rows)
  return booking
}

function listBookings() {
  const rows = listAllBookings()
  const owner = studentId()
  // 为已完成咨询的评价入口保留一条独立的本地示例。
  if (!rows.some((item) => item.id === `completed_${owner}`)) {
    const previous = slot(
      'completed_slot',
      'tea_001',
      -3,
      '10:00',
      '11:00',
      '心理中心 201 室',
    )
    rows.push({
      ...previous,
      id: `completed_${owner}`,
      slotId: previous.id,
      studentId: owner,
      contactName: '学生',
      preparation: { topic: '学习压力与情绪调节' },
      status: 'COMPLETED',
      sharedArtifacts: [],
      history: [],
      version: 1,
    })
    saveBookings(rows)
  }
  if (!rows.some((item) => item.id === `reschedule_${owner}`)) {
    const original = slot(
      `original_${owner}`,
      'tea_002',
      3,
      '14:00',
      '15:00',
      '心理中心 202 室',
    )
    const candidate = slot(
      `candidate_${owner}`,
      'tea_002',
      4,
      '14:00',
      '15:00',
      '心理中心 202 室',
    )
    wx.setStorageSync('consultation_slots_v17', [
      ...slots(),
      original,
      candidate,
    ])
    rows.push({
      ...original,
      id: `reschedule_${owner}`,
      slotId: original.id,
      studentId: owner,
      contactName: '学生',
      preparation: { topic: '近期作息调整' },
      status: 'RESCHEDULE_PROPOSED',
      sharedArtifacts: [],
      history: [],
      version: 1,
      proposal: {
        id: `proposal_${owner}`,
        originalSlotId: original.id,
        proposedSlotId: candidate.id,
        previousBookingStatus: 'CONFIRMED',
        status: 'PENDING',
        startAt: candidate.startAt,
        endAt: candidate.endAt,
        location: candidate.location,
      },
    })
    saveBookings(rows)
  }
  return rows
    .filter((item) => item.studentId === owner)
    .map((item) => ({
      ...item,
      teacherName: teacherNames[item.teacherId],
      dateTime: timeLabel(item),
      statusText: statusLabels[item.status],
      canCancel: ['PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(
        item.status,
      ),
      canRate: item.status === 'COMPLETED' && !item.rating,
      rating: item.rating
        ? { ...item.rating, starsText: '★'.repeat(item.rating.stars) }
        : null,
    }))
}

function updateBooking(id, operation) {
  const rows = listAllBookings()
  const booking = rows.find(
    (item) => item.id === id && item.studentId === studentId(),
  )
  if (!booking) throw new Error('预约不存在')
  operation(booking)
  booking.version += 1
  saveBookings(rows)
}

function cancelBooking(id) {
  updateBooking(id, (booking) => {
    if (terminal.includes(booking.status)) throw new Error('此预约已结束')
    booking.status = 'CANCELLED'
    if (booking.proposal?.status === 'PENDING')
      booking.proposal.status = 'CANCELLED'
    booking.history.push({
      action: '学生取消预约',
      createdAt: new Date().toISOString(),
    })
  })
}

function rateBooking(id, stars, comment) {
  updateBooking(id, (booking) => {
    if (
      booking.status !== 'COMPLETED' ||
      booking.rating ||
      !Number.isInteger(stars) ||
      stars < 1 ||
      stars > 5
    )
      throw new Error('该预约不可评价')
    booking.rating = {
      id: `rating_${Date.now()}`,
      bookingId: id,
      studentId: booking.studentId,
      stars,
      comment,
      createdAt: new Date().toISOString(),
    }
  })
}

function respondReschedule(id, accept) {
  updateBooking(id, (booking) => {
    const proposal = booking.proposal
    if (
      booking.status !== 'RESCHEDULE_PROPOSED' ||
      proposal?.status !== 'PENDING'
    )
      throw new Error('改约已失效')
    if (accept) {
      const next = slots().find(
        (item) =>
          item.id === proposal.proposedSlotId &&
          item.teacherId === booking.teacherId &&
          Date.parse(item.startAt) > Date.now(),
      )
      if (!next) throw new Error('新时段已不可用')
      Object.assign(booking, {
        slotId: next.id,
        startAt: next.startAt,
        endAt: next.endAt,
        location: next.location,
        status: 'CONFIRMED',
      })
    } else booking.status = proposal.previousBookingStatus
    proposal.status = accept ? 'ACCEPTED' : 'REJECTED'
    booking.history.push({
      action: accept ? '学生接受改约' : '学生拒绝改约',
      createdAt: new Date().toISOString(),
    })
  })
}

function listEmergency() {
  const rows = wx.getStorageSync('emergency_requests_v17') || []
  return rows.filter((item) => item.studentId === studentId())
}

function createEmergency(message, contactPhone) {
  const rows = wx.getStorageSync('emergency_requests_v17') || []
  const record = {
    id: `emg_${Date.now()}`,
    studentId: studentId(),
    message,
    contactPhone,
    status: 'WAITING_ACK',
    handlerTeacherId: null,
    createdAt: new Date().toISOString(),
    version: 1,
  }
  wx.setStorageSync('emergency_requests_v17', [record, ...rows])
  return record
}

module.exports = {
  availableSlots,
  createBooking,
  listBookings,
  cancelBooking,
  rateBooking,
  respondReschedule,
  listEmergency,
  createEmergency,
}
