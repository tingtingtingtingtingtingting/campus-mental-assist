import { apiRequest } from './auth'
import { statusLabel } from './business'

export const bookingStates = [
  'PENDING',
  'CONFIRMED',
  'RESCHEDULE_PROPOSED',
  'COMPLETED',
  'CANCELLED',
  'DECLINED',
  'NO_SHOW',
]
export const followUpStates = ['PENDING', 'COMPLETED', 'CANCELLED']

export function schoolDate(value = new Date()) {
  return new Date(new Date(value).getTime() + 8 * 3600000).toISOString().slice(0, 10)
}
export function schoolDateTime(value = new Date()) {
  return new Date(new Date(value).getTime() + 8 * 3600000).toISOString().slice(0, 16)
}
export function displayTime(value) {
  return value ? schoolDateTime(value).replace('T', ' ') : '—'
}
export function displaySlot(item) {
  return item?.startAt
    ? displayTime(item.startAt) + '–' + schoolDateTime(item.endAt).slice(11)
    : '—'
}
export function isoTime(value) {
  return new Date(value + '+08:00').toISOString()
}
export function stateText(value, type = 'bookings') {
  return statusLabel(value, type)
}
export function query(path, filters = {}, page = 1, pageSize = 20) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value)
  }
  return apiRequest(path + '?' + params)
}
export async function all(path, filters = {}) {
  const items = []
  for (let page = 1; ; page++) {
    const result = await query(path, filters, page, 100)
    items.push(...result.items)
    if (items.length >= result.total || !result.items.length) return items
  }
}
export function post(path, body) {
  return apiRequest(path, { method: 'POST', body })
}
export function patch(path, body) {
  return apiRequest(path, { method: 'PATCH', body })
}
