import { session } from './auth'
import { data } from './store'

export const consultationSections = ['bookings', 'students', 'followups']
export const teacherSections = [
  'dashboard',
  'emotions',
  'schedule',
  'bookings',
  'students',
  'emergency',
  'notifications',
  'articles',
  'followups',
  'agent',
  'settings',
]
export const adminSections = [
  'feedback',
  'agent',
  'settings',
  'accounts',
  'teachers',
  'tree',
  'assessments',
]

export function isAdmin() {
  return session.user?.role === 'ADMIN'
}

export function canOpenSection(section) {
  return (isAdmin() ? adminSections : teacherSections).includes(section)
}

export function homePath() {
  return isAdmin() ? '/app/feedback' : '/app/dashboard'
}

export function isOwnTeacherRecord(record) {
  const user = session.user
  if (!user || !record) return false
  return (
    (record.teacherId && record.teacherId === user.teacherId) ||
    (!record.teacherId && !!record.teacher && record.teacher === user.name)
  )
}

export function canReadRecord(section, record) {
  if (!record || !canOpenSection(section)) return false
  if (['feedback', 'accounts', 'teachers', 'tree'].includes(section)) return isAdmin()
  if (section === 'assessments') return isAdmin() && !record.studentId
  if (section === 'emergency') {
    const teacherId = session.user?.teacherId
    return (
      record.handlerTeacherId === teacherId ||
      (record.transfer?.status === 'PENDING' && record.transfer.toTeacherId === teacherId) ||
      (record.status === 'WAITING_ACK' &&
        data.teachers.some(
          (teacher) =>
            teacher.id === teacherId && teacher.emergencyReceiver && teacher.status === '正常',
        ))
    )
  }
  if (section === 'notifications') {
    if (record.target === 'emergency')
      return data.emergency.some(
        (item) => item.status === 'WAITING_ACK' && canReadRecord('emergency', item),
      )
    return record.teacherId === session.user?.teacherId
  }
  if (section === 'articles') {
    return (
      (record.authorId && record.authorId === session.user?.teacherId) ||
      (!record.authorId && record.author === session.user?.name)
    )
  }
  if (section === 'students') {
    return (
      isOwnTeacherRecord(record) ||
      data.bookings.some(
        (booking) => booking.studentId === record.id && isOwnTeacherRecord(booking),
      )
    )
  }
  if (consultationSections.includes(section)) return isOwnTeacherRecord(record)
  return true
}
