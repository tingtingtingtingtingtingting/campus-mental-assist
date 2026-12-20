import { apiRequest } from './auth'
export const emergencyStates = {
  WAITING_ACK: '待接收',
  IN_PROGRESS: '处理中',
  TRANSFERRED: '已移交',
  CLOSED: '已结束',
}
export const feedbackStates = { PENDING: '待处理', PROCESSING: '处理中', RESOLVED: '已处理' }
export const notificationTypes = {
  BOOKING: '咨询预约',
  RESCHEDULE: '改约',
  EMERGENCY: '紧急求助',
  FOLLOW_UP: '咨询随访',
  FEEDBACK: '问题反馈',
  TREE_REPLY: '树洞回复',
  ASSESSMENT_REMINDER: '测评提醒',
  MOOD_REMINDER: '情绪填报提醒',
}
export const preferenceFields = [
  ['bookingEnabled', '咨询预约通知'],
  ['followUpEnabled', '随访通知'],
  ['feedbackEnabled', '反馈回复通知'],
  ['treeReplyEnabled', '树洞回复通知'],
  ['assessmentReminderEnabled', '测评提醒'],
  ['moodReminderEnabled', '情绪填报提醒'],
]
export function pageRequest(path, filters = {}, page = 1, pageSize = 20) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  for (const [key, value] of Object.entries(filters))
    if (value !== '' && value !== undefined && value !== null) params.set(key, String(value))
  return apiRequest(path + '?' + params)
}
export function post(path, body) {
  return apiRequest(path, { method: 'POST', body })
}
export function patch(path, body) {
  return apiRequest(path, { method: 'PATCH', body })
}
export function timeText(value) {
  return value
    ? new Date(value).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
    : '—'
}
export function waitText(seconds) {
  const minutes = Math.floor((seconds || 0) / 60)
  return minutes < 1
    ? '刚刚'
    : minutes < 60
      ? minutes + ' 分钟'
      : Math.floor(minutes / 60) + ' 小时 ' + (minutes % 60) + ' 分钟'
}
