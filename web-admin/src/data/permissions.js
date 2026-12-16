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
export const adminSections = ['feedback', 'agent', 'settings', 'accounts', 'teachers']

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
  if (['feedback', 'accounts', 'teachers'].includes(section)) return isAdmin()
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
