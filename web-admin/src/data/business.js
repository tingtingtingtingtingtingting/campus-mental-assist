export const labels = {
  OPEN: '可预约',
  HELD: '待确认',
  BOOKED: '已预约',
  CLOSED: '已结束',
  EXPIRED: '已过期',
  PENDING: '待确认',
  CONFIRMED: '已确认',
  RESCHEDULE_PROPOSED: '待学生确认改约',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  DECLINED: '已拒绝',
  NO_SHOW: '未到场',
  WAITING_ACK: '待接收',
  IN_PROGRESS: '处理中',
  TRANSFERRED: '已移交',
  VISIBLE: '可见',
  HIDDEN: '已隐藏',
  DELETED: '已删除',
  RESOLVED: '已处理',
  PROCESSING: '处理中',
  DISMISSED: '已驳回',
}

export function statusLabel(status, section) {
  if (section === 'schedule' && status === 'CLOSED') return '已关闭'
  if (section === 'followups' && status === 'PENDING') return '待进行'
  return labels[status] || status
}

export function dateKey(offset = 0) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
}

export function timeAt(day, time) {
  return `${day}T${time}:00+08:00`
}

export function timeRange(record) {
  if (!record.startAt || !record.endAt) return '—'
  return `${record.startAt.slice(0, 10)} ${record.startAt.slice(11, 16)}–${record.endAt.slice(11, 16)}`
}

export function isAvailable(slot) {
  return slot.status === 'OPEN' && Date.parse(slot.startAt) > Date.now()
}

export function overlaps(first, second) {
  return (
    Date.parse(first.startAt) < Date.parse(second.endAt) &&
    Date.parse(second.startAt) < Date.parse(first.endAt)
  )
}

const slotSpecs = [
  ['slot_001', 'tea_001', 1, '09:00', '10:00', '心理中心 201 室', 'OPEN'],
  ['slot_002', 'tea_001', 1, '10:30', '11:30', '心理中心 201 室', 'HELD'],
  ['slot_003', 'tea_001', -1, '14:00', '15:00', '心理中心 201 室', 'BOOKED'],
  ['slot_004', 'tea_001', 2, '09:00', '10:00', '心理中心 201 室', 'OPEN'],
  ['slot_005', 'tea_002', 1, '14:00', '15:00', '心理中心 202 室', 'BOOKED'],
  ['slot_006', 'tea_003', 2, '15:00', '16:00', '心理中心 203 室', 'HELD'],
  ['slot_007', 'tea_002', 2, '10:00', '11:00', '心理中心 202 室', 'OPEN'],
  ['slot_008', 'tea_003', 3, '09:00', '10:00', '心理中心 203 室', 'OPEN'],
]

export const businessSlots = slotSpecs.map(
  ([id, teacherId, day, start, end, location, status]) => ({
    id,
    teacherId,
    startAt: timeAt(dateKey(day), start),
    endAt: timeAt(dateKey(day), end),
    location,
    status,
    note: '',
    version: 1,
    createdAt: timeAt(dateKey(-3), '09:00'),
  }),
)

const bookingSpecs = [
  [
    'bkg_001',
    'stu_001',
    '林同学',
    '张老师',
    'slot_002',
    'PENDING',
    '希望讨论近期考试压力与睡眠问题。',
    '获得可执行的压力调节建议',
  ],
  [
    'bkg_002',
    'stu_002',
    '陈同学',
    '张老师',
    'slot_003',
    'CONFIRMED',
    '近期与同学相处有些困扰。',
    '学习沟通方法',
  ],
  [
    'bkg_003',
    'stu_003',
    '周同学',
    '李老师',
    'slot_005',
    'CONFIRMED',
    '想谈谈课程安排。',
    '梳理近期计划',
  ],
  [
    'bkg_004',
    'stu_004',
    '吴同学',
    '王老师',
    'slot_006',
    'PENDING',
    '希望交流家庭沟通。',
    '获得支持',
  ],
]

export const businessBookings = bookingSpecs.map(
  ([id, studentId, student, teacher, slotId, status, topic, expectation]) => {
    const slot = businessSlots.find((item) => item.id === slotId)
    const createdAt = timeAt(dateKey(-2), '19:20')
    return {
      id,
      studentId,
      student,
      teacher,
      teacherId: slot.teacherId,
      slotId,
      contactName: student,
      startAt: slot.startAt,
      endAt: slot.endAt,
      location: slot.location,
      status,
      version: 1,
      preparation: { topic, expectation, notes: '' },
      createdAt,
      history: [{ action: '学生提交预约', createdAt }],
      sharedArtifacts:
        id === 'bkg_001'
          ? [
              {
                id: 'artifact_001',
                bookingId: id,
                summaryId: 'sum_001',
                summaryVersion: 1,
                title: '考试压力与作息调节',
                text: '学生在 AI 对话中提到近期学习任务集中，睡前容易反复思考考试安排。对话梳理了压力来源，并尝试将复习任务拆分为短时段，安排规律休息。学生希望在线下咨询中进一步讨论可执行的调整方法。',
                summaryCreatedAt: timeAt(dateKey(-3), '21:00'),
                createdAt,
                consentId: 'consent_001',
                consentStatus: 'ACTIVE',
              },
            ]
          : [],
    }
  },
)

export const businessEmergency = [
  {
    id: 'emg_001',
    studentId: 'stu_001',
    student: '林同学',
    message: '近期很希望有人和我谈谈，想联系学校心理老师。',
    contactPhone: '',
    handlerTeacherId: null,
    status: 'WAITING_ACK',
  },
  {
    id: 'emg_002',
    studentId: 'stu_003',
    student: '周同学',
    message: '希望尽快获得心理支持。',
    contactPhone: '',
    handlerTeacherId: 'tea_002',
    status: 'IN_PROGRESS',
  },
  {
    id: 'emg_003',
    studentId: 'stu_004',
    student: '吴同学',
    message: '想与老师联系，讨论最近的困扰。',
    contactPhone: '',
    handlerTeacherId: 'tea_003',
    status: 'TRANSFERRED',
  },
].map((item) => ({
  ...item,
  createdAt: new Date(Date.now() - 18 * 60000).toISOString(),
  version: 1,
  history: [],
}))

export const treePosts = [
  {
    id: 'tree_001',
    studentId: 'stu_001',
    author: '匿名同学',
    anonymous: true,
    content: '最近复习有些忙，希望大家都能照顾好自己。',
    tags: ['学业压力'],
    status: 'VISIBLE',
    createdAt: timeAt(dateKey(-1), '20:30'),
    replies: [{ id: 'reply_001', content: '一起加油，记得休息。', status: 'VISIBLE' }],
    reports: [],
    history: [],
  },
  {
    id: 'tree_002',
    studentId: 'stu_002',
    author: '匿名同学',
    anonymous: true,
    content: '今天想记录一下和朋友相处的困扰。',
    tags: ['人际关系'],
    status: 'VISIBLE',
    createdAt: timeAt(dateKey(-2), '14:12'),
    replies: [{ id: 'reply_002', content: '请保持友善交流。', status: 'VISIBLE' }],
    reports: [
      {
        id: 'report_001',
        targetId: 'reply_002',
        targetType: 'TREE_REPLY',
        reason: '希望核查回复内容',
        status: 'PENDING',
      },
    ],
    history: [],
  },
]
