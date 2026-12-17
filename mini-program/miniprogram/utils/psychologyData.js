// Local repository for the student preview. Java owns IDs, scores and persistence after integration.
const auth = require('./auth')
const catalog = require('./scaleCatalog')
const {
  assessmentEmotionRecord,
  businessDate,
  createAssessment,
  createEmotionRecord,
} = require('./assessmentContract')

const STORAGE_KEY = 'campus_psychology_v1'

function studentId() {
  return `local_${auth.getSession()?.account || 'student'}`
}

function read() {
  const data = wx.getStorageSync(STORAGE_KEY) || {}
  return {
    assessments: Array.isArray(data.assessments) ? data.assessments : [],
    answers: Array.isArray(data.answers) ? data.answers : [],
    moodReports: Array.isArray(data.moodReports) ? data.moodReports : [],
    emotionRecords: Array.isArray(data.emotionRecords) ? data.emotionRecords : [],
  }
}

function publishedScales() {
  return catalog.scales.filter((scale) => scale.status === 'PUBLISHED' && getScaleVersion(scale.id))
}

function getScaleVersion(scaleId) {
  const scale = catalog.scales.find((item) => item.id === scaleId && item.status === 'PUBLISHED')
  return catalog.scaleVersions.find((item) => item.id === scale?.currentVersionId && item.status === 'PUBLISHED') || null
}

function listAssessments() {
  const owner = studentId()
  return read().assessments.filter((item) => item.studentId === owner)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
}

function getAssessment(id) {
  return listAssessments().find((item) => item.id === id) || null
}

function getAssessmentAnswers(id) {
  if (!getAssessment(id)) return []
  return read().answers.filter((item) => item.assessmentId === id)
}

function saveAssessment({ id, scaleId, scaleVersionId, answers }) {
  const owner = studentId()
  const data = read()
  const existing = data.assessments.find((item) => item.id === id && item.studentId === owner)
  if (existing) return existing
  if (data.assessments.some((item) => item.id === id)) throw new Error('测评记录已存在')
  const scale = catalog.scales.find((item) => item.id === scaleId)
  const version = getScaleVersion(scaleId)
  if (!scale || !version || version.id !== scaleVersionId) throw new Error('当前量表版本不可提交')
  if (!Array.isArray(answers) || answers.length !== version.questions.length) throw new Error('请完成所有题目')
  const choices = version.questions.map((question) => {
    const answer = answers.filter((item) => item.questionId === question.id)
    const option = answer.length === 1 && question.options.find((item) => item.id === answer[0].optionId)
    if (!option) throw new Error('请选择每道题的有效选项')
    return { questionId: question.id, optionId: option.id, score: option.score }
  })
  const score = choices.reduce((sum, item) => sum + item.score, 0)
  const band = version.scoringRule.bands.find((item) => score <= item.maxScore)
  if (!band) throw new Error('量表评分规则不完整')
  const assessment = createAssessment({
    id,
    studentId: owner,
    scaleId,
    scaleVersionId,
    scaleTitle: scale.title,
    submittedAt: new Date().toISOString(),
    score,
    minScore: version.minScore,
    maxScore: version.maxScore,
    resultCode: band.resultCode,
    resultLabel: band.resultLabel,
    interpretation: band.interpretation,
    suggestion: band.suggestion,
  })
  data.assessments.unshift(assessment)
  data.answers.push(...choices.map((item) => ({
    id: `${id}_${item.questionId}`,
    assessmentId: id,
    questionId: item.questionId,
    optionId: item.optionId,
  })))
  wx.setStorageSync(STORAGE_KEY, data)
  return assessment
}

function listMoodReports() {
  return read().moodReports.filter((item) => item.studentId === studentId())
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate))
}

function saveMoodReport(input) {
  const owner = studentId()
  const data = read()
  const now = new Date().toISOString()
  if (input.reportDate !== businessDate(now) || !input.mood || ![1, 2, 3, 4, 5].includes(input.stressLevel) || !input.sleepStatus) {
    throw new Error('请完整填写今日状态')
  }
  const existing = data.moodReports.find((item) => item.studentId === owner && item.reportDate === input.reportDate)
  const report = {
    id: existing?.id || `mood_${owner}_${input.reportDate}`,
    studentId: owner,
    reportDate: input.reportDate,
    mood: input.mood,
    moodLabel: input.moodLabel || '',
    moodEmoji: input.moodEmoji || '',
    stressLevel: input.stressLevel,
    sleepStatus: input.sleepStatus,
    sleepLabel: input.sleepLabel || '',
    note: String(input.note || '').slice(0, 120),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  }
  data.moodReports = data.moodReports.filter((item) => item.id !== report.id)
  data.moodReports.unshift(report)
  wx.setStorageSync(STORAGE_KEY, data)
  return report
}

function listEmotionRecords() {
  const owner = studentId()
  return [
    ...read().emotionRecords.filter((item) => item.studentId === owner),
    ...listAssessments().map(assessmentEmotionRecord),
    ...listMoodReports().map((report) => createEmotionRecord({
      id: `emotion_${report.id}`,
      studentId: owner,
      source: 'MOOD_REPORT',
      sourceRecordId: report.id,
      recordedAt: report.updatedAt,
      label: report.moodLabel || report.mood,
      summary: '主动情绪填报',
    })),
  ].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
}

function saveEmotionRecord(input) {
  const data = read()
  const owner = studentId()
  const existing = data.emotionRecords.find((item) => item.studentId === owner && item.source === input.source && item.sourceRecordId === input.sourceRecordId)
  const record = createEmotionRecord({
    ...input,
    studentId: owner,
    id: existing?.id || `emotion_${owner}_${input.source}_${input.sourceRecordId}`,
  })
  data.emotionRecords = data.emotionRecords.filter((item) => item.id !== record.id)
  data.emotionRecords.unshift(record)
  wx.setStorageSync(STORAGE_KEY, data)
  return record
}

module.exports = {
  publishedScales, getScaleVersion, listAssessments, getAssessment, saveAssessment,
  getAssessmentAnswers, listMoodReports, saveMoodReport, listEmotionRecords, saveEmotionRecord,
}
