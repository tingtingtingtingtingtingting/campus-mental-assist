import { reactive } from 'vue'
import {
  bookings,
  students,
  emergencyRequests,
  slots,
  notifications,
  articles,
  followUps,
  accounts,
  teachers,
} from './fixtures'
import { emotionStudents } from './emotions'

const seed = {
  bookings,
  students,
  emergency: emergencyRequests,
  schedule: slots,
  notifications,
  articles,
  followups: followUps,
  accounts,
  teachers,
  emotions: emotionStudents,
  feedback: [
    {
      id: 'fb_001',
      type: '功能问题',
      content: '预约时间选择不够清楚，希望能看到更多可用时段。',
      created: '12月14日 09:30',
      handler: '待分配',
      status: '待处理',
      contact: '由学生自愿提供',
    },
  ],
}
const storageKey = 'campus-workspace-data-v2'
const teacherIds = { 张老师: 'tea_001', 李老师: 'tea_002', 王老师: 'tea_003' }
const studentIds = {
  林同学: 'stu_001',
  陈同学: 'stu_002',
  周同学: 'stu_003',
  吴同学: 'stu_004',
  郑同学: 'stu_005',
  张同学: 'stu_005',
}
const initial = (() => {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || seed
  } catch {
    return seed
  }
})()
const hydrated = structuredClone(seed)
for (const section of Object.keys(hydrated)) {
  if (Array.isArray(initial[section])) hydrated[section] = initial[section]
  for (const record of hydrated[section]) {
    if (record.student && !record.studentId) record.studentId = studentIds[record.student]
    if (record.teacher && !record.teacherId) record.teacherId = teacherIds[record.teacher]
    if (section === 'schedule' && !record.teacherId) record.teacherId = 'tea_001'
    if (section === 'articles' && record.author && !record.authorId)
      record.authorId = teacherIds[record.author]
  }
}
export const data = reactive(hydrated)
export function persist() {
  localStorage.setItem(storageKey, JSON.stringify(data))
}
export function updateItem(section, id, changes) {
  const row = data[section]?.find((x) => x.id === id)
  if (row) {
    Object.assign(row, changes)
    persist()
  }
  return row
}
export function addItem(section, row) {
  data[section].unshift(row)
  persist()
}
