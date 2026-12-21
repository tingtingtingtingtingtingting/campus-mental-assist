const auth = require('./auth')

function request(path, method = 'GET', data) {
  return auth.request(path, { method, data })
}

function query(path, filters = {}) {
  const params = Object.entries(filters)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => encodeURIComponent(key) + '=' + encodeURIComponent(value))
  return request(path + (params.length ? '?' + params.join('&') : ''))
}

function showError(error) {
  wx.showToast({ title: error.message || '操作失败，请重试', icon: 'none' })
}

async function media(id, fallback = '') {
  if (!id) return fallback
  try {
    const access = await request('/media/' + encodeURIComponent(id) + '/access')
    if (!access.requiresAuthorization) return auth.absoluteMediaUrl(access.url)
    const session = auth.getSession()
    return await new Promise((resolve, reject) => wx.downloadFile({
      url: auth.absoluteMediaUrl(access.url),
      header: { Authorization: 'Bearer ' + session.accessToken },
      success: result => result.statusCode === 200 ? resolve(result.tempFilePath) : reject(new Error('文件不可访问')),
      fail: reject
    }))
  } catch (error) {
    return fallback
  }
}

async function article(item) {
  const themes = { 情绪管理: 'mood', 学习压力: 'plan', 校园服务: 'support' }
  const variants = ['mood', 'plan', 'support']
  const index = Array.from(String(item.id)).reduce((sum, char) => sum + char.charCodeAt(0), 0)
  const theme = themes[item.category] || variants[index % variants.length]
  const fallback = '/images/knowledge/' + theme + '.svg'
  const cover = await media(item.coverMediaId, fallback)
  return {
    ...item, _id: item.id, id: item.id, coverImage: cover, img: cover,
    description: item.summary, author: item.authorName, author_name: item.authorName,
    authorName: item.authorName, tag: item.category, categoryName: item.category,
    createTime: date(item.publishedAt), create_time: date(item.publishedAt),
    collectCount: item.bookmarkCount, isRecommend: item.featured
  }
}

async function topic(item) {
  const images = await Promise.all((item.images || []).map(image => media(image.mediaId)))
  const avatar = item.anonymous ? '/images/icons/avatar.png' : await media(item.authorAvatar, '/images/icons/avatar.png')
  return {
    ...item, _id: item.id, date: item.createdAt, displayDate: date(item.createdAt),
    imageMedia: item.images || [], images: images.filter(Boolean), commentCount: item.replyCount,
    user: { isAnonymous: item.anonymous, avatarUrl: avatar, nickName: item.authorDisplayName }
  }
}

function date(value) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : ''
}

function interaction(path, kind, enabled) {
  return request(path + '/' + kind, enabled ? 'PUT' : 'DELETE')
}

function report(targetType, targetId) {
  wx.showModal({
    title: '举报内容', editable: true, placeholderText: '请填写举报原因',
    success: async result => {
      if (!result.confirm || !result.content.trim()) return
      try {
        await request('/content-reports', 'POST', { targetType, targetId, reason: result.content.trim() })
        wx.showToast({ title: '举报已提交', icon: 'success' })
      } catch (error) { showError(error) }
    }
  })
}

module.exports = { request, query, showError, media, article, topic, date, interaction, report }
