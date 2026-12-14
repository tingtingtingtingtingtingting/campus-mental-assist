import { reactive } from 'vue'

const sessionKey = 'campus-workspace-session-v2'
const saved = (() => {
  try {
    return JSON.parse(sessionStorage.getItem(sessionKey))
  } catch {
    return null
  }
})()
export const session = reactive({ user: saved })
const localAccounts = {
  teacher: { password: '123456', name: '张老师', role: 'TEACHER', hasTeacherProfile: true },
  admin: { password: '123456', name: '管理员', role: 'ADMIN', hasTeacherProfile: true },
}
export function signIn(account, password) {
  const user = localAccounts[account]
  if (!user || user.password !== password) return false
  session.user = {
    account,
    name: user.name,
    role: user.role,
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
  return !!session.user?.hasTeacherProfile
}
