// Shared v1.8 business fields. The Mini Program has the same pure functions.
const emotionSources = Object.freeze({
  AI_CHAT: 'AI 对话',
  TREE_POST: '树洞',
  MOOD_REPORT: '主动填报',
  ASSESSMENT: '测评',
})

const scaleStatuses = Object.freeze(['DRAFT', 'PUBLISHED', 'OFFLINE'])
const scaleVersionStatuses = Object.freeze(['DRAFT', 'PUBLISHED', 'RETIRED'])

function businessDate(time) {
  const timestamp = new Date(time).getTime()
  if (!Number.isFinite(timestamp)) throw new Error('无效的记录时间')
  return new Date(timestamp + 8 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function createAssessment(input) {
  const {
    id,
    studentId,
    scaleId,
    scaleVersionId = null,
    scaleTitle,
    submittedAt,
    score,
    minScore = null,
    maxScore = null,
    resultCode = null,
    resultLabel = '',
    interpretation = '',
    suggestion = '',
    dimensionScores = [],
  } = input
  if (!id || !studentId || !scaleId || !scaleTitle || !Number.isFinite(score)) {
    throw new Error('测评记录字段不完整')
  }
  if (
    scaleVersionId &&
    (!Number.isFinite(minScore) ||
      !Number.isFinite(maxScore) ||
      minScore > maxScore ||
      score < minScore ||
      score > maxScore)
  )
    throw new Error('测评得分超出版本定义范围')
  return {
    id,
    studentId,
    scaleId,
    scaleVersionId,
    scaleTitle,
    submittedAt: new Date(submittedAt).toISOString(),
    score,
    minScore,
    maxScore,
    resultCode,
    resultLabel,
    interpretation,
    suggestion,
    dimensionScores: dimensionScores.map((item) => ({ ...item })),
  }
}

function assessmentSummary(assessment) {
  const {
    id,
    studentId,
    scaleId,
    scaleVersionId,
    scaleTitle,
    submittedAt,
    score,
    minScore,
    maxScore,
    resultCode,
    resultLabel,
  } = assessment
  return {
    id,
    studentId,
    scaleId,
    scaleVersionId,
    scaleTitle,
    submittedAt,
    score,
    minScore,
    maxScore,
    resultCode,
    resultLabel,
  }
}

function createEmotionRecord(input) {
  const {
    id,
    studentId,
    source,
    sourceRecordId,
    recordedAt,
    label = null,
    intensity = null,
    modality = null,
    modelVersion = null,
    mappingVersion = null,
    visibility = 'STUDENT_AND_TEACHER',
    summary = '',
  } = input
  if (!id || !studentId || !sourceRecordId || !Object.hasOwn(emotionSources, source)) {
    throw new Error('情绪记录字段不完整')
  }
  if (
    intensity !== null &&
    (!Number.isFinite(intensity) || intensity < 1 || intensity > 5 || !mappingVersion)
  ) {
    throw new Error('情绪强度需要有效的映射版本')
  }
  if (
    source === 'ASSESSMENT' &&
    [label, intensity, modality, modelVersion, mappingVersion].some((value) => value !== null)
  ) {
    throw new Error('量表事件不包含模型情绪或强度')
  }
  return {
    id,
    studentId,
    source,
    sourceRecordId,
    recordedAt: new Date(recordedAt).toISOString(),
    label,
    intensity,
    modality,
    modelVersion,
    mappingVersion,
    visibility,
    summary,
  }
}

function assessmentEmotionRecord(assessment) {
  return createEmotionRecord({
    id: `emotion_${assessment.id}`,
    studentId: assessment.studentId,
    source: 'ASSESSMENT',
    sourceRecordId: assessment.id,
    recordedAt: assessment.submittedAt,
    summary: [assessment.scaleTitle, assessment.resultLabel].filter(Boolean).join(' · '),
  })
}

function comparableAssessments(assessments, current) {
  if (!current?.scaleVersionId) return []
  return assessments
    .filter(
      (item) =>
        item.studentId === current.studentId &&
        item.scaleId === current.scaleId &&
        item.scaleVersionId === current.scaleVersionId &&
        item.minScore === current.minScore &&
        item.maxScore === current.maxScore &&
        Number.isFinite(item.score),
    )
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
}

function counts(records, field) {
  const result = {}
  for (const record of records) {
    const value = record[field]
    if (value) result[value] = (result[value] || 0) + 1
  }
  return result
}

// Records are scoped by student, date, source and visibility before aggregation.
function summarizeEmotionDay(date, records) {
  const unique = new Map()
  for (const record of records) {
    if (businessDate(record.recordedAt) === date) {
      unique.set(`${record.studentId}:${record.source}:${record.sourceRecordId}`, record)
    }
  }
  const items = [...unique.values()]
  const mapped = items.filter((item) => Number.isFinite(item.intensity) && item.mappingVersion)
  const versions = new Set(mapped.map((item) => item.mappingVersion))
  const comparableCount = versions.size === 1 ? mapped.length : 0
  return {
    date,
    recordCount: items.length,
    sourceCounts: counts(items, 'source'),
    labelCounts: counts(items, 'label'),
    modalityCounts: counts(items, 'modality'),
    comparableCount,
    level: comparableCount
      ? mapped.reduce((sum, item) => sum + item.intensity, 0) / comparableCount
      : null,
  }
}

module.exports = { emotionSources, scaleStatuses, scaleVersionStatuses, businessDate, createAssessment, assessmentSummary, createEmotionRecord, assessmentEmotionRecord, comparableAssessments, summarizeEmotionDay }
