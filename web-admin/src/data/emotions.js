import {
  assessmentEmotionRecord,
  assessmentSummary,
  businessDate,
  createAssessment,
  createEmotionRecord,
  emotionSources,
  summarizeEmotionDay,
} from './assessmentContract'
import catalog from './scaleCatalog.json'

const studentProfiles = [
  {
    id: 'stu_001',
    name: '林同学',
    number: '202301001',
    college: '计算机学院',
    teacher: '张老师',
  },
  {
    id: 'stu_002',
    name: '陈同学',
    number: '202302018',
    college: '文学院',
    teacher: '张老师',
  },
  {
    id: 'stu_003',
    name: '周同学',
    number: '202401028',
    college: '管理学院',
    teacher: '李老师',
  },
  {
    id: 'stu_004',
    name: '吴同学',
    number: '202203106',
    college: '外国语学院',
    teacher: '王老师',
  },
  {
    id: 'stu_005',
    name: '郑同学',
    number: '202404019',
    college: '艺术学院',
    teacher: '张老师',
  },
]

export function dayKey(offset) {
  const today = Date.parse(`${businessDate(new Date())}T12:00:00+08:00`)
  return businessDate(today + offset * 86400000)
}

export const scales = catalog.scales
export const scaleVersions = catalog.scaleVersions

function demoAssessment(id, studentId, offset, time, scaleId, score) {
  const scale = scales.find((item) => item.id === scaleId)
  const version = scaleVersions.find((item) => item.id === scale.currentVersionId)
  const band = version.scoringRule.bands.find((item) => score <= item.maxScore)
  return assessmentSummary(
    createAssessment({
      id,
      studentId,
      scaleId,
      scaleVersionId: version.id,
      scaleTitle: scale.title,
      submittedAt: `${dayKey(offset)}T${time}:00+08:00`,
      score,
      minScore: version.minScore,
      maxScore: version.maxScore,
      resultCode: band.resultCode,
      resultLabel: band.resultLabel,
      interpretation: band.interpretation,
      suggestion: band.suggestion,
    }),
  )
}

// Sample summaries have stable IDs; full student answers are not in the Web fixture.
export const assessments = [
  demoAssessment('assessment_001', 'stu_001', -3, '16:15', 'GAD-7', 8),
  demoAssessment('assessment_002', 'stu_003', -2, '16:40', 'PHQ-9', 10),
  demoAssessment('assessment_003', 'stu_001', -13, '15:20', 'GAD-7', 12),
  demoAssessment('assessment_004', 'stu_002', -16, '14:20', 'GAD-7', 7),
  demoAssessment('assessment_005', 'stu_003', -18, '11:30', 'GAD-7', 8),
  demoAssessment('assessment_006', 'stu_004', -20, '16:00', 'GAD-7', 9),
]

const modalities = { 文本分析: 'TEXT', 语音分析: 'VOICE', 语音与文本融合: 'FUSION' }

const previewEmotionInputs = [
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_-26_0',
    offset: -26,
    time: '19:15',
    label: '开心',
    intensity: 3,
    modality: null,
    summary: '记录了参加校园活动后的感受。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-25_0',
    offset: -25,
    time: '20:05',
    label: '平稳',
    intensity: 2,
    modality: 'TEXT',
    summary: '分享了近期一周的学习安排。',
  },
  {
    studentId: 'stu_001',
    source: 'TREE_POST',
    sourceRecordId: 'preview_stu_001_-24_0',
    offset: -24,
    time: '21:10',
    label: '开心',
    intensity: 3,
    modality: 'TEXT',
    summary: '校园生活分享。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-22_0',
    offset: -22,
    time: '18:42',
    label: '紧张',
    intensity: 3,
    modality: 'VOICE',
    summary: '谈到课程展示的准备。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-22_1',
    offset: -22,
    time: '18:45',
    label: '紧张',
    intensity: 3,
    modality: 'FUSION',
    summary: '继续交流课程展示。',
  },
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_-21_0',
    offset: -21,
    time: '22:08',
    label: '平稳',
    intensity: 2,
    modality: null,
    summary: '记录了今日作息。',
  },
  {
    studentId: 'stu_001',
    source: 'TREE_POST',
    sourceRecordId: 'preview_stu_001_-19_0',
    offset: -19,
    time: '17:05',
    label: '难过',
    intensity: 3,
    modality: 'TEXT',
    summary: '表达了与同伴沟通时的感受。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-18_0',
    offset: -18,
    time: '19:25',
    label: '平稳',
    intensity: 2,
    modality: 'FUSION',
    summary: '讨论近期休息与学习计划。',
  },
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_-17_0',
    offset: -17,
    time: '21:30',
    label: '开心',
    intensity: 2,
    modality: null,
    summary: '记录了运动后的心情。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-15_0',
    offset: -15,
    time: '20:00',
    label: '有些疲惫',
    intensity: 3,
    modality: 'VOICE',
    summary: '谈到近期的学习和休息。',
  },
  {
    studentId: 'stu_001',
    source: 'TREE_POST',
    sourceRecordId: 'preview_stu_001_-12_0',
    offset: -12,
    time: '16:14',
    label: '平稳',
    intensity: 2,
    modality: 'TEXT',
    summary: '分享了周末日常。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-10_0',
    offset: -10,
    time: '18:32',
    label: '紧张',
    intensity: 3,
    modality: 'FUSION',
    summary: '谈到期末任务安排。',
  },
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_-9_0',
    offset: -9,
    time: '21:20',
    label: '紧张',
    intensity: 3,
    modality: null,
    summary: '记录了今日的情绪感受。',
  },
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_-13_0',
    offset: -13,
    time: '20:12',
    label: '平稳',
    intensity: 2,
    modality: null,
    summary: '记录了当天的作息。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-11_0',
    offset: -11,
    time: '18:30',
    label: '紧张',
    intensity: 3,
    modality: 'TEXT',
    summary: '提到课程任务较多。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-6_0',
    offset: -6,
    time: '09:18',
    label: '紧张',
    intensity: 3,
    modality: 'FUSION',
    summary: '谈到考试安排，模型提示压力表达。',
  },
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_-6_1',
    offset: -6,
    time: '21:03',
    label: '有些疲惫',
    intensity: 3,
    modality: null,
    summary: '记录了睡眠不稳。',
  },
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_-5_0',
    offset: -5,
    time: '19:40',
    label: '平稳',
    intensity: 2,
    modality: null,
    summary: '运动后感到放松。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-3_0',
    offset: -3,
    time: '10:20',
    label: '压力增多',
    intensity: 4,
    modality: 'TEXT',
    summary: '多次谈到复习任务。',
  },
  {
    studentId: 'stu_001',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_001_-1_0',
    offset: -1,
    time: '20:10',
    label: '紧张',
    intensity: 3,
    modality: 'VOICE',
    summary: '表达对近期考试的担忧。',
  },
  {
    studentId: 'stu_001',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_001_0_0',
    offset: 0,
    time: '09:20',
    label: '趋于平稳',
    intensity: 2,
    modality: null,
    summary: '记录了今天的感受。',
  },
  {
    studentId: 'stu_002',
    source: 'TREE_POST',
    sourceRecordId: 'preview_stu_002_-4_0',
    offset: -4,
    time: '20:12',
    label: '烦躁',
    intensity: 3,
    modality: null,
    summary: '公开文字中提到小组合作。',
  },
  {
    studentId: 'stu_002',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_002_-2_0',
    offset: -2,
    time: '18:10',
    label: '紧张',
    intensity: 3,
    modality: 'TEXT',
    summary: '谈到同伴沟通。',
  },
  {
    studentId: 'stu_002',
    source: 'AI_CHAT',
    sourceRecordId: 'preview_stu_002_-1_0',
    offset: -1,
    time: '21:00',
    label: '平稳',
    intensity: 2,
    modality: 'TEXT',
    summary: '交流了下一步沟通计划。',
  },
  {
    studentId: 'stu_003',
    source: 'MOOD_REPORT',
    sourceRecordId: 'preview_stu_003_-5_0',
    offset: -5,
    time: '11:20',
    label: '平稳',
    intensity: 2,
    modality: null,
    summary: '记录近期状态。',
  },
]

export const emotionRecords = [
  ...previewEmotionInputs.map(({ offset, time, ...record }) =>
    createEmotionRecord({
      ...record,
      id: `emotion_${record.sourceRecordId}`,
      recordedAt: `${dayKey(offset)}T${time}:00+08:00`,
      mappingVersion: 'preview-intensity-v1',
    }),
  ),
  ...assessments.map(assessmentEmotionRecord),
]

// Adapter for the existing chart. New visualizations can consume the canonical rows directly.
export function emotionDayViews(records, studentId, measurementSummaries = assessments) {
  const own = records.filter(
    (item) => item.studentId === studentId && item.visibility === 'STUDENT_AND_TEACHER',
  )
  const dates = [...new Set(own.map((item) => businessDate(item.recordedAt)))].sort()
  return dates.map((date) => {
    const rows = own.filter((item) => businessDate(item.recordedAt) === date)
    const daily = summarizeEmotionDay(date, rows)
    return {
      ...daily,
      offset: Math.round((Date.parse(date) - Date.parse(dayKey(0))) / 86400000),
      count: daily.recordCount,
      records: rows.map((record) => {
        const assessment =
          record.source === 'ASSESSMENT'
            ? measurementSummaries.find(
                (item) => item.id === record.sourceRecordId && item.studentId === studentId,
              )
            : null
        return {
          ...record,
          source: emotionSources[record.source],
          time: new Date(new Date(record.recordedAt).getTime() + 8 * 3600000)
            .toISOString()
            .slice(11, 16),
          label: assessment?.resultLabel || record.label || '心理测评',
          modality: Object.keys(modalities).find((key) => modalities[key] === record.modality),
          intensity: record.intensity === null ? '按量表版本解释' : `${record.intensity}/5`,
          assessment,
        }
      }),
    }
  })
}

export const emotionDays = Object.fromEntries(
  studentProfiles.map((student) => [student.id, emotionDayViews(emotionRecords, student.id)]),
)

export function studentEmotionView(profile, records) {
  const own = records.filter(
    (record) => record.studentId === profile.id && record.visibility === 'STUDENT_AND_TEACHER',
  )
  const recent = own.filter(
    (record) =>
      businessDate(record.recordedAt) >= dayKey(-6) && businessDate(record.recordedAt) <= dayKey(0),
  )
  const latest = own.slice().sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0]
  const last = latest
    ? new Date(new Date(latest.recordedAt).getTime() + 8 * 3600000)
        .toISOString()
        .slice(5, 16)
        .replace('-', '月')
        .replace('T', '日 ')
    : '暂无记录'
  return {
    ...profile,
    last,
    days: new Set(recent.map((record) => businessDate(record.recordedAt))).size,
    sources: [...new Set(recent.map((record) => emotionSources[record.source]))],
    change: recent.length
      ? `近7天共有 ${recent.length} 条记录，其中 ${recent.filter((record) => record.source === 'ASSESSMENT').length} 次测评。`
      : '近7天暂无记录，暂无法判断变化。',
  }
}

export const emotionStudents = studentProfiles.map((profile) =>
  studentEmotionView(profile, emotionRecords),
)
