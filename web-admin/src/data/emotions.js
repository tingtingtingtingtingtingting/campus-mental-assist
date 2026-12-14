export const emotionStudents = [
  {
    id: 'stu_001',
    name: '林同学',
    number: '202301001',
    college: '计算机学院',
    teacher: '张老师',
    last: '12月14日 09:20',
    days: 5,
    sources: ['AI 对话', '主动填报', '测评'],
    change: '近7天记录较前7天增多，压力相关表达出现得更频繁。',
  },
  {
    id: 'stu_002',
    name: '陈同学',
    number: '202302018',
    college: '文学院',
    teacher: '张老师',
    last: '12月13日 20:12',
    days: 3,
    sources: ['AI 对话', '树洞'],
    change: '可比较记录不足，暂无法判断变化。',
  },
  {
    id: 'stu_003',
    name: '周同学',
    number: '202401028',
    college: '管理学院',
    teacher: '李老师',
    last: '12月12日 16:40',
    days: 2,
    sources: ['主动填报', '测评'],
    change: '近7天与前7天记录数量相近。',
  },
  {
    id: 'stu_004',
    name: '吴同学',
    number: '202203106',
    college: '外国语学院',
    teacher: '王老师',
    last: '暂无记录',
    days: 0,
    sources: [],
    change: '暂无记录，无法判断变化。',
  },
  {
    id: 'stu_005',
    name: '郑同学',
    number: '202404019',
    college: '艺术学院',
    teacher: '张老师',
    last: '暂无记录',
    days: 0,
    sources: [],
    change: '暂无记录，无法判断变化。',
  },
]

// level=null 表示当天没有记录。不同来源的原始分数不在前端混算。
export const emotionDays = {
  stu_001: [
    {
      offset: -13,
      level: 2,
      count: 1,
      records: [
        {
          time: '20:12',
          source: '主动填报',
          label: '平稳',
          intensity: '2/5',
          summary: '记录了当天的作息。',
        },
      ],
    },
    {
      offset: -11,
      level: 3,
      count: 1,
      records: [
        {
          time: '18:30',
          source: 'AI 对话',
          modality: '文本分析',
          label: '紧张',
          intensity: '3/5',
          summary: '提到课程任务较多。',
        },
      ],
    },
    {
      offset: -6,
      level: 3,
      count: 2,
      records: [
        {
          time: '09:18',
          source: 'AI 对话',
          modality: '语音与文本融合',
          label: '紧张',
          intensity: '3/5',
          summary: '谈到考试安排，模型提示压力表达。',
        },
        {
          time: '21:03',
          source: '主动填报',
          label: '有些疲惫',
          intensity: '3/5',
          summary: '记录了睡眠不稳。',
        },
      ],
    },
    {
      offset: -5,
      level: 2,
      count: 1,
      records: [
        {
          time: '19:40',
          source: '主动填报',
          label: '平稳',
          intensity: '2/5',
          summary: '运动后感到放松。',
        },
      ],
    },
    {
      offset: -3,
      level: 4,
      count: 2,
      sourceLevels: { 'AI 对话': 4, 测评: 3 },
      records: [
        {
          time: '10:20',
          source: 'AI 对话',
          modality: '文本分析',
          label: '压力增多',
          intensity: '4/5',
          summary: '多次谈到复习任务。',
        },
        {
          time: '16:15',
          source: '测评',
          label: '需要关注',
          intensity: '按量表版本解释',
          summary: '学生授权的测评摘要。',
        },
      ],
    },
    {
      offset: -1,
      level: 3,
      count: 1,
      records: [
        {
          time: '20:10',
          source: 'AI 对话',
          modality: '语音分析',
          label: '紧张',
          intensity: '3/5',
          summary: '表达对近期考试的担忧。',
        },
      ],
    },
    {
      offset: 0,
      level: 2,
      count: 1,
      records: [
        {
          time: '09:20',
          source: '主动填报',
          label: '趋于平稳',
          intensity: '2/5',
          summary: '记录了今天的感受。',
        },
      ],
    },
  ],
  stu_002: [
    {
      offset: -4,
      level: 3,
      count: 1,
      records: [
        {
          time: '20:12',
          source: '树洞',
          label: '烦躁',
          intensity: '3/5',
          summary: '公开文字中提到小组合作。',
        },
      ],
    },
    {
      offset: -2,
      level: 3,
      count: 1,
      records: [
        {
          time: '18:10',
          source: 'AI 对话',
          modality: '文本分析',
          label: '紧张',
          intensity: '3/5',
          summary: '谈到同伴沟通。',
        },
      ],
    },
    {
      offset: -1,
      level: 2,
      count: 1,
      records: [
        {
          time: '21:00',
          source: 'AI 对话',
          modality: '文本分析',
          label: '平稳',
          intensity: '2/5',
          summary: '交流了下一步沟通计划。',
        },
      ],
    },
  ],
  stu_003: [
    {
      offset: -5,
      level: 2,
      count: 1,
      records: [
        {
          time: '11:20',
          source: '主动填报',
          label: '平稳',
          intensity: '2/5',
          summary: '记录近期状态。',
        },
      ],
    },
    {
      offset: -2,
      level: 3,
      count: 1,
      records: [
        {
          time: '16:40',
          source: '测评',
          label: '需要关注',
          intensity: '按量表版本解释',
          summary: '学生授权的测评摘要。',
        },
      ],
    },
  ],
  stu_004: [],
}

export function dayKey(offset) {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
