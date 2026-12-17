const { businessDate, comparableAssessments } = require('./assessmentContract')
const catalog = require('./scaleCatalog')

const SOURCE_COLORS = {
  AI_CHAT: '#269E92',
  TREE_POST: '#9674D0',
  MOOD_REPORT: '#E4A34D',
  ASSESSMENT: '#5B85D9'
}
const SOURCE_LABELS = {
  AI_CHAT: 'AI 对话',
  TREE_POST: '树洞',
  MOOD_REPORT: '主动填报',
  ASSESSMENT: '心理测评'
}
const SOURCE_ICONS = { AI_CHAT: '聊', TREE_POST: '树', MOOD_REPORT: '记', ASSESSMENT: '测' }

function emotionColor(label) {
  if (/开心|愉快|期待|喜悦/.test(label)) return '#E6AB4B'
  if (/平稳|平静|轻松|放松|舒缓/.test(label)) return '#269E89'
  if (/悲伤|低落|难过|疲惫/.test(label)) return '#638FD1'
  if (/紧张|焦虑|压力|不安/.test(label)) return '#DF8E53'
  if (/愤怒|烦躁|生气/.test(label)) return '#D96D7D'
  return '#9674D0'
}

function dateAt(offset = 0) {
  return businessDate(Date.parse(`${businessDate(new Date())}T12:00:00+08:00`) + offset * 86400000)
}

function versionOptions(records) {
  const unique = new Map()
  for (const record of records) {
    if (!record.scaleVersionId || unique.has(record.scaleVersionId)) continue
    const version = catalog.scaleVersions.find((item) => item.id === record.scaleVersionId)
    unique.set(record.scaleVersionId, {
      id: record.scaleVersionId,
      label: `${record.scaleTitle} · V${version?.versionNumber || 1}`
    })
  }
  return [...unique.values()]
}

function measurementTrend(records, selectedVersion) {
  const current = records.find((item) => item.scaleVersionId === selectedVersion)
  return comparableAssessments(records, current)
    .slice(-8)
    .map((item) => ({
      id: item.id,
      date: businessDate(item.submittedAt).slice(5),
      score: item.score,
      minScore: item.minScore,
      maxScore: item.maxScore,
      percent: Math.round(
        (100 * (item.score - item.minScore)) / (item.maxScore - item.minScore || 1)
      )
    }))
}

function assessmentCard(item) {
  const scale = catalog.scales.find((row) => row.id === item.scaleId)
  const version = catalog.scaleVersions.find((row) => row.id === item.scaleVersionId)
  return {
    ...item,
    timeText: businessDate(item.submittedAt),
    versionText: version ? `V${version.versionNumber}` : '历史版本',
    color: scale?.color || '#5B85D9',
    icon: scale?.icon || '📋'
  }
}

module.exports = {
  SOURCE_COLORS,
  SOURCE_LABELS,
  SOURCE_ICONS,
  emotionColor,
  dateAt,
  versionOptions,
  measurementTrend,
  assessmentCard
}
