import { reactive } from 'vue'

const sessionKey = 'campus-workspace-session-v2'
const saved = (() => {
  try {
    const user = JSON.parse(sessionStorage.getItem(sessionKey))
    if (user?.account === 'teacher' && !user.teacherId) user.teacherId = 'tea_001'
    return user
  } catch {
    return null
  }
})()
export const session = reactive({ user: saved })
const localAccounts = {
  teacher: {
    password: '123456',
    name: '张老师',
    role: 'TEACHER',
    teacherId: 'tea_001',
    hasTeacherProfile: true,
  },
  teacher2: {
    password: '123456',
    name: '李老师',
    role: 'TEACHER',
    teacherId: 'tea_002',
    hasTeacherProfile: true,
  },
  teacher3: {
    password: '123456',
    name: '王老师',
    role: 'TEACHER',
    teacherId: 'tea_003',
    hasTeacherProfile: true,
  },
  admin: {
    password: '123456',
    name: '管理员',
    role: 'ADMIN',
    hasTeacherProfile: false,
  },
}
export function signIn(account, password) {
  const user = localAccounts[account]
  if (!user || user.password !== password) return false
  session.user = {
    account,
    name: user.name,
    role: user.role,
    teacherId: user.teacherId,
    hasTeacherProfile: user.hasTeacherProfile,
  }
  sessionStorage.setItem(sessionKey, JSON.stringify(session.user))
  return true
}
export function signOut() {
  session.user = null
  sessionStorage.removeItem(sessionKey)
}
export function canAccessStudent() {
  return session.user?.role === 'TEACHER' && !!session.user?.hasTeacherProfile
}
