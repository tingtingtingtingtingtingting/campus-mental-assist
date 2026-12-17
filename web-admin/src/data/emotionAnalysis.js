import { businessDate, emotionSources, comparableAssessments } from './assessmentContract'

// Build the same aggregate view used by the charts. Raw messages, identities and answers are excluded.
export function buildAnalysisSnapshot(analytics, assessments, selectedSources) {
  const groups = new Map()
  for (const item of assessments) {
    if (!item.scaleVersionId) continue
    const key = `${item.scaleId}:${item.scaleVersionId}`
    if (!groups.has(key)) groups.set(key, item)
  }

  return {
    startDate: analytics.days[0]?.date || '',
    endDate: analytics.days.at(-1)?.date || '',
    selectedSources: selectedSources.filter((key) => Object.hasOwn(emotionSources, key)),
    recordCount: analytics.recordCount,
    observedDays: analytics.observedDays,
    distribution: analytics.distribution.map(({ name, value }) => ({ name, value })),
    sources: analytics.sourceDistribution.map(({ name, value }) => ({ name, value })),
    days: analytics.days.map(({ date, recordCount, labelCounts, sourceCounts }) => ({
      date,
      recordCount,
      labelCounts: { ...labelCounts },
      sourceCounts: { ...sourceCounts },
    })),
    assessmentCount: assessments.length,
    measurements: [...groups.values()].map((item) => ({
      scale: item.scaleTitle,
      version: item.scaleVersionId,
      minScore: item.minScore,
      maxScore: item.maxScore,
      records: comparableAssessments(assessments, item).map((row) => ({
        date: businessDate(row.submittedAt),
        score: row.score,
      })),
    })),
  }
}

export function createStatisticsReport(snapshot) {
  const { days, distribution, sources, recordCount, observedDays, measurements, assessmentCount } =
    snapshot
  const labeledCount = distribution.reduce((sum, item) => sum + item.value, 0)
  const dominant = distribution[0]
  const coverage = days.length ? Math.round((observedDays / days.length) * 100) : 0
  const peak = days.reduce(
    (highest, day) => (day.recordCount > (highest?.recordCount || 0) ? day : highest),
    null,
  )
  const overview = `所选 ${days.length} 天内记录 ${recordCount} 条，覆盖 ${observedDays} 天（${coverage}%）。${dominant ? `出现最多的情绪标签为「${dominant.name}」，共 ${dominant.value} 条，占有标签记录的 ${Math.round((dominant.value / labeledCount) * 100)}%。` : '当前范围暂无情绪标签记录。'}`

  const findings = []
  if (peak)
    findings.push(
      `${peak.date} 的记录数量最多，为 ${peak.recordCount} 条，可结合当日来源明细进一步了解。`,
    )
  if (sources.length)
    findings.push(
      `记录来源主要为${sources.map((item) => `${emotionSources[item.name] || item.name} ${item.value} 条`).join('、')}。来源和记录频率的差异会影响类别占比。`,
    )
  if (dominant && days.length >= 2) {
    const midpoint = Math.floor(days.length / 2)
    const fraction = (range) => {
      const total = range.reduce(
        (sum, day) => sum + Object.values(day.labelCounts).reduce((count, n) => count + n, 0),
        0,
      )
      const count = range.reduce((sum, day) => sum + (day.labelCounts[dominant.name] || 0), 0)
      return { total, count }
    }
    const earlier = fraction(days.slice(0, midpoint))
    const later = fraction(days.slice(midpoint))
    if (earlier.total && later.total)
      findings.push(
        `「${dominant.name}」在前半段为 ${earlier.count}/${earlier.total} 条有标签记录，后半段为 ${later.count}/${later.total} 条，可结合记录来源比较表达变化。`,
      )
  }
  if (!findings.length) findings.push('现有记录不足以归纳情绪类别的变化趋势。')

  const assessment = measurements
    .map((group) => {
      const first = group.records[0]
      const latest = group.records.at(-1)
      if (!first) return null
      if (group.records.length === 1)
        return `${group.scale}在 ${first.date} 记录 ${first.score} 分，只有一次有效测评。`
      const delta = latest.score - first.score
      return `${group.scale}同版本共 ${group.records.length} 次测评，${first.date} 为 ${first.score} 分，${latest.date} 为 ${latest.score} 分，变化 ${delta > 0 ? '+' : ''}${delta} 分。结合量表定义及学生实际情况解释。`
    })
    .filter(Boolean)
  if (!assessment.length)
    assessment.push(
      assessmentCount
        ? '现有测评缺少可靠的版本信息，暂无法比较得分。'
        : '所选范围内未发现心理测评记录。',
    )

  return {
    overview,
    findings,
    assessment,
    suggestions: [
      '结合有代表性的记录日期和咨询情况，了解学生近期的学习、生活及主观感受。',
      '由心理教师决定是否需要主动沟通、继续观察或邀请学生使用合适的咨询服务。',
    ],
    limitations: [
      `本次有记录日期占 ${coverage}%，空白日期无法反映学生当日实际感受。`,
      '情绪标签和测评分数用于辅助观察，解释需结合量表版本及教师专业判断。',
    ],
  }
}

export async function requestEmotionAnalysis(snapshot, signal) {
  const response = await fetch('/api/preview/emotion-analysis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
    signal,
  })

  if (
    response.status === 404 ||
    (response.ok && !response.headers.get('content-type')?.includes('application/json'))
  ) {
    return { mode: 'statistics', report: createStatisticsReport(snapshot) }
  }
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('分析服务返回异常，请重试。')
  const result = await response.json()
  if (result.code === 'MODEL_NOT_CONFIGURED') {
    return { mode: 'statistics', report: createStatisticsReport(snapshot) }
  }
  if (!response.ok || !result.report) throw new Error(result.message || '分析生成失败，请重试。')
  return result
}
