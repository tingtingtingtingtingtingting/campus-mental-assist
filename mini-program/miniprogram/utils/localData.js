// 静态页面阶段的数据容器。接入 Java API 后由各业务接口替换。
const PREFIX = 'campus_local_'
const USER_KEY = 'campus_local_user_id'
const auth = require('./auth')

const INITIAL = {
  topic: [
    { _id: 'mock_001', content: '最近一直在赶项目和准备面试，每天都睡不好，明明已经很努力了，但还是会忍不住怀疑自己是不是不够好。', tags: ['焦虑'], mood: '焦虑', date: Date.now() - 25 * 60000, likeCount: 12, commentCount: 3, user: { isAnonymous: true }, hidden: false },
    { _id: 'mock_002', content: '好像越来越害怕和别人深度相处了，很怕付出真心之后又落空，慢慢习惯把情绪藏起来。', tags: ['难过'], mood: '难过', date: Date.now() - 3 * 3600000, likeCount: 26, commentCount: 7, user: { isAnonymous: true }, hidden: false },
    { _id: 'mock_003', content: '今天傍晚看到很好看的晚霞，希望大家都能找到属于自己的小温柔。', tags: ['开心'], mood: '开心', date: Date.now() - 12 * 3600000, likeCount: 41, commentCount: 9, user: { isAnonymous: true }, hidden: false }
  ],
  post_article: [
    { _id: 'article_001', title: '在忙碌的学习中照顾自己', description: '给自己留一点休息和整理情绪的时间。', author_name: '心理中心', tag: '情绪管理', create_time: '2026-12-01', audit_status: 'published', img: '/images/logo.png' },
    { _id: 'article_002', title: '考试前可以尝试的小练习', description: '从呼吸和作息开始，慢慢找回自己的节奏。', author_name: '心理中心', tag: '学业压力', create_time: '2026-11-28', audit_status: 'published', img: '/images/logo.png' }
  ]
}

function currentUserId() {
  const session = auth.getSession()
  if (session) return session.studentId
  let id = wx.getStorageSync(USER_KEY)
  if (!id) {
    id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    wx.setStorageSync(USER_KEY, id)
  }
  return id
}

function rowsOf(name) {
  const rows = wx.getStorageSync(PREFIX + name)
  return Array.isArray(rows) ? rows : (INITIAL[name] || []).slice()
}

function saveRows(name, rows) {
  wx.setStorageSync(PREFIX + name, rows)
}

const command = {
  neq: value => ({ $op: 'neq', value }),
  all: value => ({ $op: 'all', value }),
  in: value => ({ $op: 'in', value }),
  exists: value => ({ $op: 'exists', value }),
  or: value => ({ $op: 'or', value }),
  inc: value => ({ $op: 'inc', value })
}

function matches(row, condition) {
  if (!condition || !Object.keys(condition).length) return true
  if (condition.$op === 'or') return condition.value.some(part => matches(row, part))
  return Object.keys(condition).every(key => {
    const expected = condition[key]
    const actual = row[key]
    if (expected instanceof RegExp) return expected.test(String(actual || ''))
    if (expected && expected.$op === 'neq') return actual !== expected.value
    if (expected && expected.$op === 'all') return Array.isArray(actual) && expected.value.every(value => actual.includes(value))
    if (expected && expected.$op === 'in') return expected.value.includes(actual)
    if (expected && expected.$op === 'exists') return (actual !== undefined) === expected.value
    return actual === expected
  })
}

function dispatch(promise, options) {
  if (!options || (!options.success && !options.fail && !options.complete)) return promise
  return promise.then(
    value => { if (options.success) options.success(value); return value },
    error => { if (options.fail) options.fail(error); return null }
  ).finally(() => { if (options.complete) options.complete() })
}

function collection(name) {
  const state = { condition: null, order: null, skip: 0, limit: null }
  const query = {
    where(value) { state.condition = { ...(state.condition || {}), ...value }; return this },
    orderBy(field, direction) { state.order = { field, direction }; return this },
    skip(value) { state.skip = value; return this },
    limit(value) { state.limit = value; return this },
    get(options) {
      const promise = Promise.resolve().then(() => {
        let data = rowsOf(name).filter(row => matches(row, state.condition))
        if (state.order) {
          const { field, direction } = state.order
          data = data.slice().sort((a, b) => {
            const left = a[field] ?? ''
            const right = b[field] ?? ''
            return (left > right ? 1 : left < right ? -1 : 0) * (direction === 'desc' ? -1 : 1)
          })
        }
        data = data.slice(state.skip, state.limit === null ? undefined : state.skip + state.limit)
        return { data }
      })
      return dispatch(promise, options)
    },
    count(options) {
      return dispatch(Promise.resolve().then(() => ({ total: rowsOf(name).filter(row => matches(row, state.condition)).length })), options)
    },
    add(options = {}) {
      const promise = Promise.resolve().then(() => {
        const _id = `${name}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
        const row = { ...options.data, _id, _openid: currentUserId() }
        saveRows(name, [...rowsOf(name), row])
        return { _id }
      })
      return dispatch(promise, options)
    },
    doc(id) {
      return {
        get(options) {
          const promise = Promise.resolve().then(() => {
            const data = rowsOf(name).find(row => row._id === id)
            if (!data) throw new Error('记录不存在')
            return { data }
          })
          return dispatch(promise, options)
        },
        update(options = {}) {
          const promise = Promise.resolve().then(() => {
            const rows = rowsOf(name)
            const index = rows.findIndex(row => row._id === id)
            if (index < 0) throw new Error('记录不存在')
            const next = { ...rows[index] }
            Object.keys(options.data || {}).forEach(key => {
              const value = options.data[key]
              next[key] = value && value.$op === 'inc' ? (Number(next[key]) || 0) + value.value : value
            })
            rows[index] = next
            saveRows(name, rows)
            return { updated: 1 }
          })
          return dispatch(promise, options)
        },
        remove(options = {}) {
          const promise = Promise.resolve().then(() => {
            const rows = rowsOf(name)
            saveRows(name, rows.filter(row => row._id !== id))
            return { removed: rows.length - rowsOf(name).length }
          })
          return dispatch(promise, options)
        }
      }
    }
  }
  return query
}

function invoke(options) {
  const promise = Promise.resolve().then(() => {
    const data = options.data || {}
    let result = { code: 200 }
    switch (options.name) {
      case 'currentUser': result = { openid: currentUserId() }; break
      case 'profile': result = { code: 200, data: { status: 'normal' } }; break
      case 'deleteTopic': saveRows('topic', rowsOf('topic').filter(row => row._id !== data.topicId)); break
      case 'deleteReply': saveRows('replay', rowsOf('replay').filter(row => row._id !== data.replayId)); break
      case 'updateTopic': {
        const rows = rowsOf('topic')
        const index = rows.findIndex(row => row._id === data.topicId)
        if (index >= 0) {
          rows[index] = { ...rows[index], ...data, images: data.images, tags: data.tags, user: data.user, voice_file_id: data.voice_file_id, voice_duration_sec: data.voice_duration_sec }
          saveRows('topic', rows)
        }
        break
      }
      case 'listMoodReports': result = { code: 200, data: rowsOf('mood_reports').filter(row => row._openid === currentUserId()).slice(0, data.limit || 10) }; break
      case 'saveMoodReport': {
        const rows = rowsOf('mood_reports')
        const index = rows.findIndex(row => row._openid === currentUserId() && row.reportDate === data.reportDate)
        const record = { ...data, _id: index >= 0 ? rows[index]._id : `mood_${Date.now()}`, _openid: currentUserId(), createdAt: Date.now() }
        if (index >= 0) rows[index] = record
        else rows.unshift(record)
        saveRows('mood_reports', rows)
        result = { code: 200, message: index >= 0 ? 'updated' : 'created', data: record }
        break
      }
    }
    return { result }
  })
  return dispatch(promise, options)
}

function uploadFile(options) {
  return dispatch(Promise.resolve({ fileID: options.filePath }), options)
}

function getTempFileURL(options) {
  const fileList = (options.fileList || []).map(fileID => ({ fileID, tempFileURL: /^https?:|^wxfile:|^\//.test(fileID) ? fileID : '' }))
  return dispatch(Promise.resolve({ fileList }), options)
}

module.exports = {
  collection, command, currentUserId, invoke, uploadFile, getTempFileURL,
  RegExp: options => new RegExp(options.regexp, options.options || ''),
  serverDate: () => new Date()
}
