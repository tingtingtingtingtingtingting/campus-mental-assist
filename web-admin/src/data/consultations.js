import { data, persist } from './store'
import { session } from './auth'
import { isAvailable, overlaps, timeAt } from './business'

const terminal = ['COMPLETED', 'CANCELLED', 'DECLINED', 'NO_SHOW']

export function bookingActions(booking) {
  if (!booking || terminal.includes(booking.status)) return []
  if (booking.status === 'PENDING') return ['CONFIRMED', 'RESCHEDULE_PROPOSED', 'DECLINED']
  if (booking.status === 'CONFIRMED')
    return ['COMPLETED', 'NO_SHOW', 'RESCHEDULE_PROPOSED', 'CANCELLED']
  return ['CANCELLED']
}

function changeSlot(id, status) {
  const slot = data.schedule.find((item) => item.id === id)
  if (slot) Object.assign(slot, { status, version: slot.version + 1 })
}

function releaseSlot(id) {
  const slot = data.schedule.find((item) => item.id === id)
  if (slot) changeSlot(id, Date.parse(slot.startAt) > Date.now() ? 'OPEN' : 'EXPIRED')
}

export function applyBooking(booking, status, { reason, slotId, followUp, followUpDate }) {
  if (booking.teacherId !== session.user?.teacherId || !bookingActions(booking).includes(status))
    throw new Error('该操作不适用于当前预约。')
  if (
    ['DECLINED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'RESCHEDULE_PROPOSED'].includes(status) &&
    !reason.trim()
  )
    throw new Error('请填写处理说明。')
  if (['COMPLETED', 'NO_SHOW'].includes(status) && Date.parse(booking.endAt) > Date.now())
    throw new Error('咨询时段结束后才能记录完成或未到场。')
  if (status === 'CONFIRMED' && Date.parse(booking.startAt) <= Date.now())
    throw new Error('预约时段已过期。')
  if (status === 'RESCHEDULE_PROPOSED') {
    const slot = data.schedule.find(
      (item) => item.id === slotId && item.teacherId === booking.teacherId,
    )
    if (!slot || !isAvailable(slot) || Date.parse(booking.startAt) <= Date.now())
      throw new Error('请选择有效的开放时段。')
    if (
      data.bookings.some(
        (item) =>
          item.id !== booking.id &&
          item.studentId === booking.studentId &&
          !terminal.includes(item.status) &&
          overlaps(item, slot),
      )
    )
      throw new Error('学生在该时段已有预约。')
    booking.proposal = {
      id: `proposal_${Date.now()}`,
      bookingId: booking.id,
      originalSlotId: booking.slotId,
      proposedSlotId: slot.id,
      previousBookingStatus: booking.status,
      status: 'PENDING',
      reason,
      startAt: slot.startAt,
      endAt: slot.endAt,
      location: slot.location,
      createdAt: new Date().toISOString(),
    }
    changeSlot(slot.id, 'HELD')
  }
  if (status === 'COMPLETED') {
    if (followUp && (!followUpDate || Date.parse(timeAt(followUpDate, '09:00')) <= Date.now()))
      throw new Error('请选择未来的随访日期。')
    const now = new Date().toISOString()
    data.consultationNotes.push({
      id: `note_${Date.now()}`,
      bookingId: booking.id,
      studentId: booking.studentId,
      teacherId: booking.teacherId,
      consultedAt: booking.startAt,
      content: reason,
      createdAt: now,
      version: 1,
    })
    booking.completedAt = now
    if (followUp) {
      let activeCase = data.followUpCases.find(
        (item) =>
          item.studentId === booking.studentId &&
          item.teacherId === booking.teacherId &&
          item.status === 'OPEN',
      )
      if (!activeCase) {
        activeCase = {
          id: `case_${Date.now()}`,
          studentId: booking.studentId,
          teacherId: booking.teacherId,
          sourceBookingId: booking.id,
          status: 'OPEN',
          openedAt: now,
        }
        data.followUpCases.push(activeCase)
      }
      data.followups.unshift({
        id: `fu_${Date.now()}`,
        caseId: activeCase.id,
        studentId: booking.studentId,
        teacherId: booking.teacherId,
        student: booking.student,
        teacher: booking.teacher,
        scheduledAt: timeAt(followUpDate, '09:00'),
        purpose: '咨询后跟进',
        result: '待联系',
        status: 'PENDING',
      })
    }
    changeSlot(booking.slotId, 'COMPLETED')
  }
  if (status === 'CONFIRMED') changeSlot(booking.slotId, 'BOOKED')
  if (status === 'NO_SHOW') changeSlot(booking.slotId, 'EXPIRED')
  if (['CANCELLED', 'DECLINED'].includes(status)) {
    releaseSlot(booking.slotId)
    if (booking.proposal?.status === 'PENDING') {
      releaseSlot(booking.proposal.proposedSlotId)
      booking.proposal.status = 'CANCELLED'
    }
  }
  booking.history.push({
    fromStatus: booking.status,
    toStatus: status,
    actor: session.user.name,
    reason,
    createdAt: new Date().toISOString(),
  })
  booking.status = status
  booking.version += 1
  persist()
}

export function closeFollowUp(caseId, reason) {
  const item = data.followUpCases.find(
    (entry) =>
      entry.id === caseId && entry.teacherId === session.user?.teacherId && entry.status === 'OPEN',
  )
  if (!item) throw new Error('跟进记录不可操作。')
  if (!reason.trim()) throw new Error('请填写结束跟进原因。')
  if (data.followups.some((task) => task.caseId === caseId && task.status === 'PENDING'))
    throw new Error('请先完成或取消该跟进下的待办任务。')
  Object.assign(item, { status: 'CLOSED', closeReason: reason, closedAt: new Date().toISOString() })
  persist()
}

export function scheduleFollowUp(caseId, date, purpose) {
  const item = data.followUpCases.find(
    (entry) =>
      entry.id === caseId && entry.teacherId === session.user?.teacherId && entry.status === 'OPEN',
  )
  if (!item || !purpose.trim() || !date || Date.parse(timeAt(date, '09:00')) <= Date.now())
    throw new Error('请填写有效的后续随访日期与计划。')
  const student = data.students.find((entry) => entry.id === item.studentId)
  data.followups.unshift({
    id: `fu_${Date.now()}`,
    caseId,
    studentId: item.studentId,
    teacherId: item.teacherId,
    student: student?.name,
    teacher: session.user.name,
    scheduledAt: timeAt(date, '09:00'),
    purpose: purpose.trim(),
    result: '待联系',
    status: 'PENDING',
  })
  persist()
}
