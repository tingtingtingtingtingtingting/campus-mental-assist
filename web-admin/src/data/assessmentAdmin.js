import { businessDate } from './assessmentContract'
import { session } from './auth'
import { data, persist } from './store'

export const scaleStatusLabels = { DRAFT: '草稿', PUBLISHED: '已发布', OFFLINE: '已下架' }
export const scaleVersionLabels = { DRAFT: '草稿', PUBLISHED: '已发布', RETIRED: '历史版本' }
export const scaleCategories = ['情绪', '焦虑', '抑郁', '压力', '睡眠', '人际', '综合', '其他']

function requireAdmin() {
  if (session.user?.role !== 'ADMIN') throw new Error('当前账号无量表管理权限')
}
function copy(value) {
  return JSON.parse(JSON.stringify(value))
}
function audit(scaleId, action, versionId = null) {
  data.assessmentAudit.unshift({
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    scaleId,
    scaleVersionId: versionId,
    action,
    actor: session.user.name,
    createdAt: new Date().toISOString(),
  })
}

export function saveScale(input, id = null) {
  requireAdmin()
  const code = String(input.code || '')
    .trim()
    .toUpperCase()
  const title = String(input.title || '').trim()
  const category = String(input.category || '').trim()
  if (!code || !/^[A-Z0-9_-]+$/.test(code) || !title || !category)
    throw new Error('请填写有效的量表编码、名称与分类')
  if (data.scales.some((item) => item.code === code && item.id !== id))
    throw new Error('量表编码已存在')
  const fields = {
    title,
    category,
    description: String(input.description || '').trim(),
    timeEstimate: String(input.timeEstimate || '').trim(),
  }
  let scale = data.scales.find((item) => item.id === id)
  if (id) {
    if (!scale) throw new Error('量表不存在')
    Object.assign(scale, fields, { version: scale.version + 1 })
    audit(scale.id, '更新量表资料')
  } else {
    scale = {
      id: code,
      code,
      ...fields,
      status: 'DRAFT',
      currentVersionId: null,
      version: 1,
      questionCount: 0,
      color: '#6685ca',
      icon: '📋',
    }
    data.scales.unshift(scale)
    audit(scale.id, '新增量表')
  }
  persist()
  return scale
}

export function createVersionDraft(scaleId) {
  requireAdmin()
  const scale = data.scales.find((item) => item.id === scaleId)
  if (!scale) throw new Error('量表不存在')
  const existing = data.scaleVersions.find(
    (item) => item.scaleId === scaleId && item.status === 'DRAFT',
  )
  if (existing) return existing
  const versions = data.scaleVersions.filter((item) => item.scaleId === scaleId)
  const previous = versions.slice().sort((a, b) => b.versionNumber - a.versionNumber)[0]
  const versionNumber = (previous?.versionNumber || 0) + 1
  const draft = {
    id: `${scaleId}_v${versionNumber}`,
    scaleId,
    versionNumber,
    status: 'DRAFT',
    publishedAt: null,
    minScore: previous?.minScore ?? 0,
    maxScore: previous?.maxScore ?? 0,
    questions: previous ? copy(previous.questions) : [],
    scoringRule: previous ? copy(previous.scoringRule) : { method: 'SUM_OPTION_SCORE', bands: [] },
  }
  data.scaleVersions.unshift(draft)
  audit(scaleId, '创建版本草稿', draft.id)
  persist()
  return draft
}

export function scoreRange(questions) {
  return questions.reduce(
    (range, question) => {
      const scores = question.options.map((item) => Number(item.score)).filter(Number.isFinite)
      if (scores.length) {
        range.minScore += Math.min(...scores)
        range.maxScore += Math.max(...scores)
      }
      return range
    },
    { minScore: 0, maxScore: 0 },
  )
}

export function validateVersion(version) {
  const questions = version.questions
  if (!questions.length) throw new Error('请至少添加一道题目')
  if (version.scoringRule.method !== 'SUM_OPTION_SCORE')
    throw new Error('当前仅支持选项分值求和规则')
  if (new Set(questions.map((item) => item.id)).size !== questions.length)
    throw new Error('题目编号重复')
  for (const [index, question] of questions.entries()) {
    if (!question.text.trim() || question.options.length < 2)
      throw new Error(`第 ${index + 1} 题需要题干和至少两个选项`)
    if (
      new Set(question.options.map((item) => item.id)).size !== question.options.length ||
      question.options.some(
        (item) => !item.label.trim() || item.score === '' || !Number.isInteger(Number(item.score)),
      )
    )
      throw new Error(`第 ${index + 1} 题选项或分值不完整`)
  }
  const range = scoreRange(questions)
  const { bands } = version.scoringRule
  if (!bands.length) throw new Error('请配置结果解释区间')
  if (
    new Set(bands.map((item) => item.resultCode)).size !== bands.length ||
    bands.some(
      (item) =>
        !item.resultCode?.trim() ||
        !item.resultLabel.trim() ||
        !item.interpretation.trim() ||
        item.maxScore === '' ||
        !Number.isInteger(Number(item.maxScore)),
    )
  )
    throw new Error('每个结果区间需有效上限、标签及解释')
  let previous = range.minScore - 1
  for (const band of bands) {
    if (Number(band.maxScore) <= previous || Number(band.maxScore) > range.maxScore)
      throw new Error('结果区间上限需递增且位于量表分数范围内')
    previous = Number(band.maxScore)
  }
  if (previous !== range.maxScore) throw new Error('最后一个结果区间上限必须等于量表最高分')
  return range
}

export function saveVersionDraft(input) {
  requireAdmin()
  const draft = data.scaleVersions.find((item) => item.id === input.id && item.status === 'DRAFT')
  if (!draft) throw new Error('只有草稿版本可以编辑')
  const questions = copy(input.questions)
  const scoringRule = copy(input.scoringRule)
  Object.assign(draft, { questions, scoringRule, ...scoreRange(questions) })
  audit(draft.scaleId, '保存题库和评分草稿', draft.id)
  persist()
  return draft
}

export function publishVersion(input) {
  requireAdmin()
  const draft = data.scaleVersions.find((item) => item.id === input.id && item.status === 'DRAFT')
  if (!draft) throw new Error('当前版本不能发布')
  const scale = data.scales.find((item) => item.id === draft.scaleId)
  if (!scale) throw new Error('量表不存在')
  const range = validateVersion(input)
  const questions = copy(input.questions)
  for (const question of questions)
    for (const option of question.options) option.score = Number(option.score)
  const scoringRule = copy(input.scoringRule)
  for (const band of scoringRule.bands) band.maxScore = Number(band.maxScore)
  const old = data.scaleVersions.find((item) => item.id === scale.currentVersionId)
  if (old) old.status = 'RETIRED'
  Object.assign(draft, {
    questions,
    scoringRule,
    ...range,
    status: 'PUBLISHED',
    publishedAt: new Date().toISOString(),
  })
  Object.assign(scale, {
    currentVersionId: draft.id,
    status: 'PUBLISHED',
    questionCount: questions.length,
    version: scale.version + 1,
  })
  audit(scale.id, '发布量表版本', draft.id)
  persist()
  return draft
}

export function setScaleAvailability(scaleId, active) {
  requireAdmin()
  const scale = data.scales.find((item) => item.id === scaleId)
  const published = data.scaleVersions.find(
    (item) => item.id === scale?.currentVersionId && item.status === 'PUBLISHED',
  )
  if (!scale || !published) throw new Error('请先发布有效量表版本')
  scale.status = active ? 'PUBLISHED' : 'OFFLINE'
  scale.version += 1
  audit(scale.id, active ? '重新上架量表' : '下架量表', published.id)
  persist()
}

// Administrator views only receive aggregated groups, never per-student records.
export const minimumStatisticGroup = 3
export function assessmentStatistics(records, versions, { from, to, scaleId = 'ALL' }) {
  const selected = records.filter(
    (item) =>
      businessDate(item.submittedAt) >= from &&
      businessDate(item.submittedAt) <= to &&
      (scaleId === 'ALL' || item.scaleId === scaleId),
  )
  const people = (rows) => new Set(rows.map((item) => item.studentId)).size
  const groups = new Map()
  for (const row of selected) {
    const key = row.scaleVersionId || `${row.scaleId}_legacy`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }
  const visible = people(selected) >= minimumStatisticGroup
  return {
    visible,
    count: visible ? selected.length : null,
    people: visible ? people(selected) : null,
    groups: [...groups].map(([key, rows]) => {
      const version = versions.find((item) => item.id === key)
      const eligible = people(rows) >= minimumStatisticGroup
      const labels = new Map()
      for (const row of rows) {
        const label = row.resultLabel || '未分类'
        if (!labels.has(label)) labels.set(label, [])
        labels.get(label).push(row)
      }
      return {
        key,
        title: rows[0].scaleTitle,
        version: version ? `V${version.versionNumber}` : '历史版本',
        people: eligible ? people(rows) : null,
        count: eligible ? rows.length : null,
        distribution: eligible
          ? [...labels]
              .filter(([, items]) => people(items) >= minimumStatisticGroup)
              .map(([name, items]) => ({ name, value: items.length }))
          : [],
      }
    }),
  }
}
