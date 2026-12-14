import { reactive } from 'vue'
import {
  bookings,
  students,
  emergencyRequests,
  slots,
  notifications,
  articles,
  treePosts,
  reports,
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
  tree: treePosts,
  reports,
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
const initial = (() => {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || seed
  } catch {
    return seed
  }
})()
export const data = reactive(structuredClone(initial))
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
