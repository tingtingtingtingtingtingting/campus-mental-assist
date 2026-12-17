import { reactive } from 'vue'
import { students, notifications, articles, followUps, accounts, teachers } from './fixtures'
import {
  assessments,
  emotionRecords,
  emotionStudents,
  scales,
  scaleVersions,
  studentEmotionView,
} from './emotions'
import {
  businessBookings,
  businessEmergency,
  businessSlots,
  treePosts,
  timeAt,
  dateKey,
} from './business'

const seed = {
  bookings: businessBookings,
  students,
  emergency: businessEmergency,
  schedule: businessSlots,
  notifications,
  articles,
  followups: followUps.map((item, index) => ({
    ...item,
    caseId: `case_${index}`,
    scheduledAt: timeAt(dateKey(index === 2 ? -2 : 0), '10:00'),
    status: index === 2 ? 'COMPLETED' : 'PENDING',
  })),
  followUpCases: [],
  consultationNotes: [],
  tree: treePosts,
  accounts,
  teachers,
  emotions: emotionStudents,
  emotionRecords,
  assessments,
  scales,
  scaleVersions,
  assessmentAudit: [],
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
const storageKey = 'campus-workspace-data-v3'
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
    const current = JSON.parse(localStorage.getItem(storageKey))
    if (current) return current
    const previous = JSON.parse(localStorage.getItem('campus-workspace-data-v2')) || {}
    // Preserve unrelated prototype data; replace legacy business fixtures with the v1.7 model.
    return {
      ...seed,
      ...Object.fromEntries(
        ['accounts', 'teachers', 'articles', 'feedback', 'notifications', 'emotions']
          .filter((key) => Array.isArray(previous[key]))
          .map((key) => [key, previous[key]]),
      ),
    }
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
    if (section === 'teachers' && record.emergencyReceiver === undefined)
      record.emergencyReceiver = true
    if (section === 'notifications' && record.target !== 'emergency' && !record.teacherId)
      record.teacherId = 'tea_001'
    if (section === 'articles' && record.author && !record.authorId)
      record.authorId = teacherIds[record.author]
  }
}
// Older previews may have persisted the initial three assessment fixtures.
for (const section of ['assessments', 'emotionRecords']) {
  const ids = new Set(hydrated[section].map((item) => item.id))
  hydrated[section].push(...seed[section].filter((item) => !ids.has(item.id)))
}
const emotionProfiles = new Map(emotionStudents.map((profile) => [profile.id, profile]))
for (const profile of hydrated.emotions) {
  emotionProfiles.set(profile.id, { ...emotionProfiles.get(profile.id), ...profile })
}
hydrated.emotions = [...emotionProfiles.values()].map((profile) =>
  studentEmotionView(
    {
      ...profile,
      observations: hydrated.emotions.find((item) => item.id === profile.id)?.observations || [],
    },
    hydrated.emotionRecords,
  ),
)
export const data = reactive(hydrated)
if (!data.followUpCases.length) {
  for (const item of data.followups) {
    data.followUpCases.push({
      id: item.caseId,
      studentId: item.studentId,
      teacherId: item.teacherId,
      status: item.status === 'COMPLETED' ? 'CLOSED' : 'OPEN',
      openedAt: item.scheduledAt,
    })
  }
}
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
