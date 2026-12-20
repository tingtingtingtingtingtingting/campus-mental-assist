import { reactive } from 'vue'
import { apiRequest } from './auth'
import { validateVersion } from './assessmentAdmin'

export const assessmentCatalog = reactive({ scales: [], scaleVersions: [], assessmentAudit: [] })

export async function allPages(path, filters = {}) {
  const items = []
  let page = 1
  for (;;) {
    const params = new URLSearchParams({ ...filters, page: String(page), pageSize: '100' })
    const result = await apiRequest(path + '?' + params)
    items.push(...result.items)
    if (items.length >= result.total || !result.items.length) return items
    page += 1
  }
}

export async function loadCatalog() {
  const scales = await allPages('/admin/scales')
  const details = await Promise.all(scales.map((scale) => apiRequest('/admin/scales/' + scale.id)))
  assessmentCatalog.scales = scales
  assessmentCatalog.scaleVersions = details.flatMap((item) => item.versions)
}

export async function loadScaleLogs(id) {
  if (!id) return
  const result = await apiRequest('/admin/scales/' + id + '/audit-logs?pageSize=20')
  assessmentCatalog.assessmentAudit = result.items.map((item) => ({ ...item, scaleId: id }))
}

function current(id) {
  const scale = assessmentCatalog.scales.find((item) => item.id === id)
  if (!scale) throw new Error('量表不存在')
  return scale
}

export async function saveScale(input, id) {
  const body = {
    title: input.title.trim(),
    category: input.category,
    description: input.description || '',
    timeEstimate: input.timeEstimate || '',
  }
  const result = await apiRequest(id ? '/admin/scales/' + id : '/admin/scales', {
    method: id ? 'PATCH' : 'POST',
    body: id
      ? { ...body, version: current(id).version }
      : { ...body, code: input.code.trim().toUpperCase() },
  })
  await loadCatalog()
  return result
}

export async function createVersionDraft(id) {
  const result = await apiRequest('/admin/scales/' + id + '/versions', {
    method: 'POST',
    body: { version: current(id).version },
  })
  await loadCatalog()
  await loadScaleLogs(id)
  return result
}

export async function saveVersionDraft(input) {
  const questions = input.questions.map((question) => ({
    ...question,
    options: question.options.map((option) => ({ ...option, score: Number(option.score) })),
  }))
  const scoringRule = {
    ...input.scoringRule,
    bands: input.scoringRule.bands.map((band) => ({ ...band, maxScore: Number(band.maxScore) })),
  }
  const result = await apiRequest('/admin/scale-versions/' + input.id, {
    method: 'PATCH',
    body: {
      version: input.version,
      questions,
      scoringRule,
      reviewReference: input.reviewReference || null,
    },
  })
  await loadCatalog()
  await loadScaleLogs(result.scaleId)
  return result
}

export async function publishVersion(input) {
  validateVersion(input)
  if (!input.reviewReference?.trim()) throw new Error('请填写量表出处、适用范围和专业审核依据')
  const draft = await saveVersionDraft(input)
  const result = await apiRequest('/admin/scale-versions/' + draft.id + '/publish', {
    method: 'POST',
    body: { version: draft.version, reviewReference: input.reviewReference.trim() },
  })
  await loadCatalog()
  await loadScaleLogs(result.scaleId)
  return result
}

export async function setScaleAvailability(id, active, reason) {
  await apiRequest('/admin/scales/' + id + '/' + (active ? 'online' : 'offline'), {
    method: 'POST',
    body: { version: current(id).version, reason },
  })
  await loadCatalog()
  await loadScaleLogs(id)
}
