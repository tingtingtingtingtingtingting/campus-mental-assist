const auth = require('./auth')
const { createEmotionRecord, businessDate } = require('./assessmentContract')
const { MOOD_OPTIONS } = require('./treeHoleOptions')

async function request(path, method = 'GET', data, header) {
  return auth.request(path, { method, data, header })
}
async function query(path, filters = {}) {
  const params = Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => encodeURIComponent(key) + '=' + encodeURIComponent(value))
  return request(path + (params.length ? '?' + params.join('&') : ''))
}
async function allPages(path, filters = {}) {
  const items = []
  for (let page = 1; ; page += 1) {
    const result = await query(path, { ...filters, page, pageSize: 100 })
    items.push(...result.items)
    if (items.length >= result.total || !result.items.length) return items
  }
}
function publishedScales() { return allPages('/scales') }
function getScaleDetail(id) { return request('/scales/' + encodeURIComponent(id)) }
function listAssessments(filters = {}) { return allPages('/me/assessments', filters) }
function getAssessmentReport(id) { return request('/me/assessments/' + encodeURIComponent(id)) }
async function saveAssessment({ id, scaleId, scaleVersionId, answers }) {
  const result = await request('/me/assessments', 'POST', { scaleId, scaleVersionId, answers }, { 'Idempotency-Key': id })
  return result.assessment
}
function moodView(row) {
  if (!row) return null
  const mood = MOOD_OPTIONS.find(item => item.value === row.mood)
  const sleepLabels = { good: '睡得不错', normal: '一般', poor: '睡得不好' }
  return { ...row, moodLabel: mood?.label || '', moodEmoji: mood?.emoji || '', sleepLabel: sleepLabels[row.sleepStatus] || '' }
}
async function listMoodReports() { return (await allPages('/me/mood-reports')).map(moodView) }
async function getMoodReport(date = businessDate(new Date())) { return moodView(await request('/me/mood-reports/' + date)) }
async function saveMoodReport(input) {
  return moodView(await request('/me/mood-reports/' + input.reportDate, 'PUT', {
    mood: input.mood, stressLevel: input.stressLevel, sleepStatus: input.sleepStatus, note: input.note,
    version: input.version || null
  }))
}
async function saveQuickMood(mood, date, version) {
  return moodView(await request('/me/mood-reports/' + date + '/mood', 'PATCH', { mood, version: version || null }))
}
function listEmotionRecords(filters = {}) { return allPages('/me/emotion-records', filters) }
function emotionTrend(filters) { return query('/me/emotion-trend', filters) }
function emotionCalendar(filters) { return query('/me/emotion-calendar', filters) }
function recommendation() { return request('/me/assessment-recommendation') }

// The existing AI conversation preview is kept separate until the model service is implemented.
function saveEmotionRecord(input) {
  const key = 'campus_ai_preview_emotions_v1'
  const studentId = auth.getSession()?.studentId
  if (!studentId) return null
  const rows = wx.getStorageSync(key) || []
  const existing = rows.find(item => item.studentId === studentId && item.source === input.source && item.sourceRecordId === input.sourceRecordId)
  const record = createEmotionRecord({ ...input, studentId, id: existing?.id || 'preview_' + Date.now() + '_' + Math.random().toString(36).slice(2) })
  wx.setStorageSync(key, [record, ...rows.filter(item => item.id !== record.id)])
  return record
}
module.exports = {
  publishedScales, getScaleDetail, listAssessments, getAssessmentReport, saveAssessment, listMoodReports,
  getMoodReport, saveMoodReport, saveQuickMood, listEmotionRecords, emotionTrend, emotionCalendar, recommendation, saveEmotionRecord
}
