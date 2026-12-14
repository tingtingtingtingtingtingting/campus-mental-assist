// pages/post/postKnowledgeDetail/postKnowledgeDetail.js
const db = require('../../../utils/localData')
const app = getApp()

const LIKED_KEY = 'likedArticles'
const COLLECTED_KEY = 'collectedArticles'

function getSafeStorage(key, fallback) {
  try {
    const value = wx.getStorageSync(key)
    return value === '' || value === undefined || value === null ? fallback : value
  } catch (error) {
    return fallback
  }
}

function setSafeStorage(key, value) {
  try {
    wx.setStorageSync(key, value)
  } catch (error) {}
}

function getStoredArray(key) {
  const value = getSafeStorage(key, [])
  return Array.isArray(value) ? value : []
}

function buildDisplayArticle(article) {
  return {
    ...article,
    viewCount: Number(article.viewCount ?? 0),
    likeCount: Number(article.likeCount ?? 0),
    collectCount: Number(article.collectCount ?? 0),
    commentCount: Number(article.commentCount ?? 0)
  }
}

Page({

  /**
   * 页面的初始数据
   */
  data: {
    articleId: '',
    article: null,
    relatedArticles: [],
    loading: true,
    showSkeleton: true,
    showBackTop: false,
    isLiked: false,
    isCollected: false,
    likeCount: 0,
    collectCount: 0,
    commentCount: 0,
    comments: [],
    commentInput: '',
    commentLoading: false,
    scrollTop: 0,
    useLocalData: true,
    likeLoading: false,
    collectLoading: false,
    viewCountTracked: false
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    console.log('【详情页】接收到的options:', options)
    
    const { id } = options
    console.log('【详情页】提取的文章ID:', id)
    
    if (id) {
      this.setData({ articleId: id })
      this.loadArticleDetail(id)
    } else {
      console.error('【详情页错误】未接收到文章ID')
      wx.showToast({
        title: '文章不存在',
        icon: 'none'
      })
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    }
  },

  /**
   * 加载文章详情
   */
  loadArticleDetail(articleId) {
    console.log('【加载文章】开始加载文章详情，ID:', articleId)
    this.setData({ loading: true, showSkeleton: true })

    if (!this.data.useLocalData) {
      this.loadMockArticleDetail(articleId)
      return
    }

    this.fetchArticleFromCollections(articleId)
      .then(({ article, source }) => {
        console.log('【详情页】文章加载成功:', { articleId, source, localId: article._id })
        const displayArticle = buildDisplayArticle(article)

        this.setData({
          article: displayArticle,
          articleSource: source,
          loading: false,
          showSkeleton: false,
          isLiked: false,
          isCollected: false,
          likeCount: displayArticle.likeCount || 0,
          collectCount: displayArticle.collectCount || 0,
          commentCount: displayArticle.commentCount || 0,
          viewCountTracked: false
        })

        this.loadInteractionState(articleId)
        this.loadRelatedArticles(this.extractRelatedKey(article), articleId, source)
        this.loadComments(articleId)
        this.updateViewCount(articleId)
      })
      .catch(err => {
        console.error('【加载文章失败】本地数据查询错误:', err)
        this.loadMockArticleDetail(articleId)
      })
  },

  fetchArticleFromCollections(articleId) {
    return db.collection('knowledge').doc(articleId).get()
      .then(res => {
        if (!res.data) {
          return Promise.reject(new Error('ARTICLE_NOT_FOUND'))
        }
        return {
          article: this.normalizeLocalArticle(res.data),
          source: 'knowledge'
        }
      })
  },

  normalizeLocalArticle(article) {
    return {
      ...article,
      coverImage: article.coverImage || article.img || '',
      summary: article.summary || article.description || '',
      content: article.content || article.inline_markdown || article.description || '',
      category: article.category || article.tag || 'popular',
      categoryName: article.categoryName || article.tag || '心理百科',
      author: article.author || article.author_name || '心晴校园',
      createTime: article.createTime || article.create_time || '',
      viewCount: Number(article.viewCount || 0),
      likeCount: Number(article.likeCount || 0),
      collectCount: Number(article.collectCount || 0),
      commentCount: Number(article.commentCount || 0),
      tags: article.tags || (article.tag ? [article.tag] : [])
    }
  },

  extractRelatedKey(article) {
    return article.tag || article.category || 'popular'
  },

  getOpenId() {
    if (app.globalData.openid) {
      return Promise.resolve(app.globalData.openid)
    }
    return new Promise((resolve, reject) => {
      db.invoke({
        name: 'currentUser',
        success: (res) => {
          const openid = res.result?.openid || res.result?.openId || ''
          if (!openid) {
            reject(new Error('OPENID_NOT_FOUND'))
            return
          }
          app.globalData.openid = openid
          resolve(openid)
        },
        fail: reject
      })
    })
  },

  syncStoredToggle(key, articleId, enabled) {
    const storedIds = getStoredArray(key)
    const nextIds = enabled
      ? (storedIds.includes(articleId) ? storedIds : [...storedIds, articleId])
      : storedIds.filter(id => id !== articleId)
    setSafeStorage(key, nextIds)
  },

  loadInteractionState(articleId) {
    const fallbackLiked = getStoredArray(LIKED_KEY).includes(articleId)
    const fallbackCollected = getStoredArray(COLLECTED_KEY).includes(articleId)

    this.setData({
      isLiked: fallbackLiked,
      isCollected: fallbackCollected
    })

    if (!this.data.useLocalData || this.data.articleSource === 'mock') {
      return
    }

    this.getOpenId()
      .then(openid => Promise.all([
        db.collection('knowledge_likes').where({ articleId, openid }).limit(1).get().catch(err => {
          console.warn('加载点赞状态失败:', err)
          return null
        }),
        db.collection('knowledge_collects').where({ articleId, openid }).limit(1).get().catch(err => {
          console.warn('加载收藏状态失败:', err)
          return null
        })
      ]))
      .then(([likeRes, collectRes]) => {
        const nextLiked = likeRes ? (likeRes.data || []).length > 0 : fallbackLiked
        const nextCollected = collectRes ? (collectRes.data || []).length > 0 : fallbackCollected
        this.syncStoredToggle(LIKED_KEY, articleId, nextLiked)
        this.syncStoredToggle(COLLECTED_KEY, articleId, nextCollected)
        this.setData({
          isLiked: nextLiked,
          isCollected: nextCollected
        })
      })
      .catch(err => {
        console.warn('加载互动状态失败:', err)
      })
  },

  refreshArticleCounters(articleId) {
    const source = this.data.articleSource
    if (!this.data.useLocalData || !source || source === 'mock') {
      return Promise.resolve()
    }

    return db.collection(source).doc(articleId).get()
      .then(res => {
        if (!res.data) return
        const article = this.normalizeLocalArticle(res.data)
        this.setData({
          likeCount: article.likeCount || 0,
          collectCount: article.collectCount || 0,
          commentCount: article.commentCount || 0,
          'article.viewCount': article.viewCount || 0,
          'article.likeCount': article.likeCount || 0,
          'article.collectCount': article.collectCount || 0,
          'article.commentCount': article.commentCount || 0
        })
      })
      .catch(err => {
        console.warn('刷新文章计数失败:', err)
      })
  },

  getCommentsStorageKey(articleId) {
    return `knowledgeComments:${articleId}`
  },

  loadLocalComments(articleId) {
    const comments = getSafeStorage(this.getCommentsStorageKey(articleId), [])
    return Array.isArray(comments) ? comments : []
  },

  saveLocalComments(articleId, comments) {
    setSafeStorage(this.getCommentsStorageKey(articleId), comments)
  },

  /**
   * 使用模拟数据加载文章详情（备用方案）
   */
  loadMockArticleDetail(articleId) {
    console.log('【加载文章】使用模拟数据')

    setTimeout(() => {
      const allArticles = this.getMockArticleData()
      const article = allArticles.find(item => item._id === articleId)

      if (article) {
        const displayArticle = buildDisplayArticle(article)

        this.setData({
          article: displayArticle,
          articleSource: 'mock',
          loading: false,
          showSkeleton: false,
          isLiked: false,
          isCollected: false,
          likeCount: displayArticle.likeCount || 0,
          collectCount: displayArticle.collectCount || 0,
          commentCount: displayArticle.commentCount || 0,
          viewCountTracked: false
        })

        this.loadInteractionState(articleId)

        this.loadRelatedArticles(article.category, articleId, 'mock')
        this.loadComments(articleId)
        this.updateViewCount(articleId)
      } else {
        this.handleArticleNotFound(articleId)
      }
    }, 300)
  },

  handleArticleNotFound(articleId) {
    this.setData({ loading: false, showSkeleton: false })
    console.error('【加载文章失败】未找到ID为', articleId, '的文章')
    wx.showToast({ title: '文章不存在', icon: 'none' })
  },

  loadRelatedArticles(category, currentId, source) {
    console.log('【加载推荐】分类:', category, '当前文章ID:', currentId)

    if (!this.data.useLocalData || source === 'mock') {
      this.loadMockRelatedArticles(category, currentId)
      return
    }

    db.collection(source)
      .where({
        category,
        _id: db.command.neq(currentId)
      })
      .limit(5)
      .get()
      .then(res => {
        const relatedArticles = (res.data || []).map(item => this.normalizeLocalArticle(item))
        this.setData({ relatedArticles })
      })
      .catch(err => {
        console.error('【加载推荐失败】本地数据查询错误:', err)
        this.loadMockRelatedArticles(category, currentId)
      })
  },

  loadMockRelatedArticles(category, currentId) {
    const allArticles = this.getMockArticleData()
    const related = allArticles
      .filter(item => (item.tag || item.category) === category && item._id !== currentId)
      .slice(0, 5)

    this.setData({ relatedArticles: related })
  },

  updateViewCount(articleId) {
    if (this.data.viewCountTracked) {
      return
    }

    const nextViewCount = Number(this.data.article?.viewCount || 0) + 1
    this.setData({
      viewCountTracked: true,
      'article.viewCount': nextViewCount
    })

    const source = this.data.articleSource
    if (!this.data.useLocalData || !source || source === 'mock') {
      return
    }

    this.syncArticleCounter('viewCount', 1)
      .then(() => {
        this.refreshArticleCounters(articleId)
      })
      .catch(err => {
        console.error('更新阅读量失败:', err)
        this.setData({
          viewCountTracked: false,
          'article.viewCount': Math.max(0, nextViewCount - 1)
        })
      })
  },

  loadComments(articleId) {
    const localComments = this.loadLocalComments(articleId)
    this.setData({ comments: localComments })

    if (!this.data.useLocalData) return

    db.collection('knowledge_comments')
      .where({ articleId })
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get()
      .then(res => {
        const localComments = (res.data || []).map(item => ({
          ...item,
          timeText: this.formatCommentTime(item.createdAt)
        }))
        const mergedComments = [...localComments]
        localComments.forEach(localItem => {
          if (!mergedComments.some(localItem => localItem.localId && localItem.localId === localItem.localId)) {
            mergedComments.push(localItem)
          }
        })
        this.saveLocalComments(articleId, mergedComments)
        this.setData({ comments: mergedComments })
      })
      .catch(err => {
        console.error('加载评论失败:', err)
      })
  },

  formatCommentTime(timeValue) {
    if (!timeValue) return '刚刚'
    const raw = timeValue instanceof Date
      ? timeValue
      : timeValue.toDate
        ? timeValue.toDate()
        : new Date(timeValue)
    if (Number.isNaN(raw.getTime())) return '刚刚'
    const now = Date.now()
    const diff = now - raw.getTime()
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
    return `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, '0')}-${String(raw.getDate()).padStart(2, '0')}`
  },

  onCommentInput(e) {
    this.setData({ commentInput: e.detail.value })
  },

  submitComment() {
    const content = (this.data.commentInput || '').trim()
    if (!content) {
      wx.showToast({ title: '请输入评论内容', icon: 'none' })
      return
    }
    if (this.data.commentLoading) return

    const userInfo = app.globalData.userInfo || {}
    const savedNickname = getSafeStorage('userNickname', '')
    const savedAvatarUrl = getSafeStorage('userAvatarUrl', '')
    const commentUserName = userInfo.nickName || savedNickname || '匿名用户'
    const commentAvatarUrl = userInfo.avatarUrl || savedAvatarUrl || '/images/icons/avatar.png'
    const comment = {
      localId: `comment-${Date.now()}`,
      content,
      userName: commentUserName,
      avatarUrl: commentAvatarUrl,
      createdAt: Date.now(),
      timeText: '刚刚'
    }

    const nextComments = [comment, ...this.data.comments]
    const nextCommentCount = Number(this.data.commentCount || 0) + 1

    this.setData({
      commentLoading: true,
      commentInput: '',
      comments: nextComments,
      commentCount: nextCommentCount,
      'article.commentCount': nextCommentCount
    })
    this.saveLocalComments(this.data.articleId, nextComments)

    db.invoke({
      name: 'currentUser',
      success: (openRes) => {
        const openid = openRes.result?.openid || openRes.result?.openId || ''
        db.collection('knowledge_comments').add({
          data: {
            articleId: this.data.articleId,
            content,
            openid,
            userName: comment.userName,
            avatarUrl: comment.avatarUrl,
            localId: comment.localId,
            createdAt: db.serverDate()
          },
          success: () => {
            this.syncArticleCounter('commentCount', 1)
            this.setData({ commentLoading: false })
            wx.showToast({ title: '评论成功', icon: 'success' })
          },
          fail: () => {
            this.setData({ commentLoading: false })
            wx.showToast({ title: '评论已保存', icon: 'success' })
          }
        })
      },
      fail: () => {
        this.setData({ commentLoading: false })
        wx.showToast({ title: '评论已保存', icon: 'success' })
      }
    })
  },

  onLike() {
    const { articleId, isLiked, likeCount, articleSource, likeLoading } = this.data
    if (likeLoading) return
    console.log('点击点赞:', { articleId, articleSource, isLiked, likeCount })

    const nextLiked = !isLiked
    const nextCount = Math.max(0, Number(likeCount || 0) + (nextLiked ? 1 : -1))

    this.setData({
      likeLoading: true,
      isLiked: nextLiked,
      likeCount: nextCount,
      'article.likeCount': nextCount
    })

    this.syncLikeToLocal(articleId, nextLiked)
      .then(() => {
        this.syncStoredToggle(LIKED_KEY, articleId, nextLiked)
        wx.showToast({ title: nextLiked ? '点赞成功' : '已取消点赞', icon: nextLiked ? 'success' : 'none' })
      })
      .catch(err => {
        console.error('同步点赞失败:', err)
        this.setData({
          isLiked,
          likeCount,
          'article.likeCount': likeCount
        })
        wx.showToast({ title: '点赞失败', icon: 'none' })
      })
      .finally(() => {
        this.setData({ likeLoading: false })
        this.refreshArticleCounters(articleId)
      })
  },

  onCollect() {
    const { articleId, isCollected, collectCount, article, articleSource, collectLoading } = this.data
    if (collectLoading) return
    console.log('点击收藏:', { articleId, articleSource, isCollected, collectCount })

    const nextCollected = !isCollected
    const nextCount = Math.max(0, Number(collectCount || 0) + (nextCollected ? 1 : -1))

    this.setData({
      collectLoading: true,
      isCollected: nextCollected,
      collectCount: nextCount,
      'article.collectCount': nextCount
    })

    this.syncCollectToLocal(articleId, nextCollected, article)
      .then(() => {
        this.syncStoredToggle(COLLECTED_KEY, articleId, nextCollected)
        wx.showToast({ title: nextCollected ? '收藏成功' : '已取消收藏', icon: nextCollected ? 'success' : 'none' })
      })
      .catch(err => {
        console.error('同步收藏失败:', err)
        this.setData({
          isCollected,
          collectCount,
          'article.collectCount': collectCount
        })
        wx.showToast({ title: '收藏失败', icon: 'none' })
      })
      .finally(() => {
        this.setData({ collectLoading: false })
        this.refreshArticleCounters(articleId)
      })
  },

  syncArticleCounter(field, delta) {
    const source = this.data.articleSource
    const articleId = this.data.articleId
    if (!this.data.useLocalData || !source || source === 'mock') {
      console.warn('跳过计数同步:', { field, delta, source, articleId, useLocalData: this.data.useLocalData })
      return Promise.resolve()
    }
    console.log('开始同步文章计数:', { source, articleId, field, delta })
    return db.collection(source).doc(articleId).update({
      data: {
        [field]: db.command.inc(delta)
      }
    }).then(res => {
      console.log('文章计数同步成功:', { source, articleId, field, delta, res })
      return res
    }).catch(err => {
      console.error(`同步${field}失败:`, { source, articleId, field, delta, err })
      return Promise.reject(err)
    })
  },

  syncLikeToLocal(articleId, isLike) {
    return this.syncArticleCounter('likeCount', isLike ? 1 : -1)
      .then(() => {
        if (!this.data.useLocalData) {
          return
        }
        return this.getOpenId().then(openid => {
          const collection = db.collection('knowledge_likes')
          if (isLike) {
            return collection.where({ articleId, openid }).limit(1).get()
              .then(res => {
                if ((res.data || []).length > 0) {
                  return
                }
                return collection.add({
                  data: {
                    articleId,
                    openid,
                    createdAt: db.serverDate()
                  }
                })
              })
          }
          return collection.where({ articleId, openid }).get()
            .then(res => Promise.all((res.data || []).map(item => collection.doc(item._id).remove())))
        })
      })
  },

  syncCollectToLocal(articleId, isCollect, article) {
    return this.syncArticleCounter('collectCount', isCollect ? 1 : -1)
      .then(() => {
        if (!this.data.useLocalData) {
          return
        }
        return this.getOpenId().then(openid => {
          const collection = db.collection('knowledge_collects')
          if (isCollect) {
            return collection.where({ articleId, openid }).limit(1).get()
              .then(res => {
                if ((res.data || []).length > 0) {
                  return
                }
                return collection.add({
                  data: {
                    articleId,
                    openid,
                    title: article?.title || '',
                    coverImage: article?.coverImage || '',
                    summary: article?.summary || '',
                    createdAt: db.serverDate()
                  }
                })
              })
          }
          return collection.where({ articleId, openid }).get()
            .then(res => Promise.all((res.data || []).map(item => collection.doc(item._id).remove())))
        })
      })
  },

  /**
   * 跳转到相关文章
   */
  goToRelatedArticle(e) {
    const { id } = e.currentTarget.dataset
    wx.redirectTo({
      url: `/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=${id}`
    })
  },

  /**
   * 返回顶部
   */
  onBackTop() {
    this.setData({ scrollTop: 0 })
  },

  /**
   * 页面滚动
   */
  onPageScroll(e) {
    const { scrollTop } = e
    const showBackTop = scrollTop > 600
    if (showBackTop !== this.data.showBackTop) {
      this.setData({ showBackTop })
    }
  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {
    const { article } = this.data
    return {
      title: article ? article.title : '心理百科',
      path: `/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=${this.data.articleId}`,
      imageUrl: article ? article.coverImage : ''
    }
  },

  /**
   * 分享到朋友圈
   */
  onShareTimeline() {
    const { article } = this.data
    return {
      title: article ? article.title : '心理百科',
      query: `id=${this.data.articleId}`,
      imageUrl: article ? article.coverImage : ''
    }
  },

  /**
   * 获取模拟文章数据
   */
  getMockArticleData() {
    return [
      {
        _id: '1',
        title: '考试焦虑怎么办？心理老师来支招',
        summary: '考试是学生学习过程中不可避免的环节，但过度焦虑会影响发挥。本文将介绍几种有效的缓解考试焦虑的方法。',
        coverImage: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=400',
        content: `
          <h2>什么是考试焦虑？</h2>
          <p>考试焦虑是指在考试情境下产生的一种紧张、不安、恐惧的情绪体验。适度的焦虑可以提高注意力和反应速度，但过度的焦虑则会影响考试发挥。</p>
          
          <h2>考试焦虑的表现</h2>
          <p>考试焦虑可能表现为以下几个方面：</p>
          <ul>
            <li><strong>生理反应：</strong>心跳加速、出汗、手抖、头痛、胃痛等</li>
            <li><strong>心理反应：</strong>紧张、恐惧、担心、注意力难以集中</li>
            <li><strong>行为反应：</strong>坐立不安、反复检查、逃避考试</li>
          </ul>
          
          <h2>缓解考试焦虑的方法</h2>
          <h3>1. 充分准备</h3>
          <p>提前复习，做好充分的知识准备是缓解焦虑的基础。制定合理的复习计划，按部就班地完成复习任务。</p>
          
          <h3>2. 深呼吸放松</h3>
          <p>当感到紧张时，可以尝试深呼吸放松法：</p>
          <ol>
            <li>慢慢吸气，数4秒</li>
            <li>屏住呼吸，数4秒</li>
            <li>慢慢呼气，数4秒</li>
            <li>重复3-5次</li>
          </ol>
          
          <h3>3. 积极自我暗示</h3>
          <p>用积极的语言鼓励自己，如"我已经准备好了"、"我能发挥出正常水平"等。避免消极的自我暗示。</p>
          
          <h3>4. 合理作息</h3>
          <p>考试前保证充足的睡眠，避免熬夜复习。良好的精神状态是正常发挥的前提。</p>
          
          <h2>考试当天的建议</h2>
          <p>考试当天，建议：</p>
          <ul>
            <li>提前到达考场，熟悉环境</li>
            <li>带好必要的文具和证件</li>
            <li>先浏览试卷，合理分配时间</li>
            <li>遇到难题不要慌张，先做会的题目</li>
          </ul>
          
          <h2>需要专业帮助的情况</h2>
          <p>如果考试焦虑严重影响学习和生活，建议寻求专业心理咨询师的帮助。专业的心理干预可以帮助你更好地应对焦虑。</p>
        `,
        category: 'study',
        categoryName: '学业压力',
        subCategory: '考试技巧',
        tags: ['考试', '焦虑', '学习技巧'],
        author: '心理老师王老师',
        createTime: '2026-06-20',
        viewCount: 1256,
        likeCount: 89,
        collectCount: 34,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '2',
        title: '学会情绪调节，做情绪的主人',
        summary: '情绪是人对客观事物的态度体验和行为反应。学会调节情绪，对青少年的心理健康至关重要。',
        coverImage: 'https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400',
        content: `
          <h2>认识情绪</h2>
          <p>情绪是人类心理活动的重要组成部分，它反映了我们对周围事物的态度和感受。情绪没有好坏之分，关键是如何表达和管理。</p>
          
          <h2>情绪的类型</h2>
          <p>基本情绪包括：喜、怒、哀、惧。这些情绪会以不同的组合和强度出现，形成丰富多彩的情感体验。</p>
          
          <h2>情绪调节技巧</h2>
          <h3>1. 情绪日记</h3>
          <p>每天记录自己的情绪变化，分析情绪产生的原因，有助于更好地了解自己。</p>
          
          <h3>2. 暂停法</h3>
          <p>当遇到强烈情绪时，先深呼吸，给自己10秒钟的暂停时间，避免冲动行为。</p>
          
          <h3>3. 情绪表达</h3>
          <p>找信任的人倾诉，或者通过写作、绘画等方式表达情绪，不要压抑。</p>
          
          <h2>培养积极情绪</h2>
          <p>积极情绪可以通过以下方式培养：</p>
          <ul>
            <li>感恩练习：每天记录三件值得感恩的事</li>
            <li>运动锻炼：释放压力，改善心情</li>
            <li>培养爱好：做自己喜欢的事情</li>
            <li>帮助他人：获得成就感和价值感</li>
          </ul>
        `,
        category: 'emotion',
        categoryName: '情绪管理',
        subCategory: '情绪管理基础',
        tags: ['情绪', '调节', '心理健康'],
        author: '心理咨询师李老师',
        createTime: '2026-06-19',
        viewCount: 982,
        likeCount: 67,
        collectCount: 28,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '3',
        title: '如何与室友建立良好的宿舍关系',
        summary: '宿舍是大学生活的重要组成部分，良好的宿舍关系能让大学生活更加愉快。',
        coverImage: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400',
        content: `
          <h2>宿舍关系的重要性</h2>
          <p>宿舍是大学生活的第二个家，良好的宿舍关系对学习和心理健康都有积极影响。</p>
          
          <h2>建立良好关系的建议</h2>
          <h3>1. 尊重彼此的生活习惯</h3>
          <p>每个人都有自己的作息时间和生活习惯，学会尊重和包容是和谐相处的基础。</p>
          
          <h3>2. 制定宿舍公约</h3>
          <p>开学初可以和室友一起制定宿舍公约，明确作息时间、卫生值日等规则。</p>
          
          <h3>3. 积极参与集体活动</h3>
          <p>一起吃饭、运动、学习，增进感情，创造美好回忆。</p>
          
          <h2>处理矛盾的方法</h2>
          <p>遇到矛盾时，要冷静沟通，换位思考，寻求双方都能接受的解决方案。</p>
        `,
        category: 'relation',
        categoryName: '人际关系',
        subCategory: '同伴关系',
        tags: ['宿舍', '人际', '大学生活'],
        author: '学生辅导员张老师',
        createTime: '2026-06-18',
        viewCount: 856,
        likeCount: 54,
        collectCount: 19,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '4',
        title: '青少年抑郁的识别与应对',
        summary: '青少年抑郁是一个需要高度重视的心理健康问题。了解抑郁的表现，学会识别和应对。',
        coverImage: 'https://images.unsplash.com/photo-1493836512294-502baa1986e2?w=400',
        content: `
          <h2>青少年抑郁的常见表现</h2>
          <p>持续的情绪低落、兴趣减退、睡眠问题等可能是抑郁的信号。</p>
          
          <h2>如何应对</h2>
          <h3>1. 及时寻求专业帮助</h3>
          <p>如果出现抑郁症状，应该及时寻求心理咨询师或精神科医生的帮助。</p>
          
          <h3>2. 保持规律作息</h3>
          <p>规律的作息有助于稳定情绪，改善睡眠质量。</p>
          
          <h3>3. 倾诉与支持</h3>
          <p>与家人、朋友或专业人士倾诉，获得情感支持。</p>
        `,
        category: 'popular',
        categoryName: '心理科普',
        subCategory: '心理健康科普',
        tags: ['抑郁', '青少年', '心理健康'],
        author: '精神科医生刘医生',
        createTime: '2026-06-17',
        viewCount: 1102,
        likeCount: 78,
        collectCount: 45,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '5',
        title: '识别自伤自杀信号的预警指南',
        summary: '了解自伤自杀的预警信号，及时伸出援手，可能挽救一个生命。',
        coverImage: 'https://images.unsplash.com/photo-1489824904134-891ab64532f1?w=400',
        content: `
          <h2>预警信号</h2>
          <p>言语信号、行为变化、情绪变化等都可能是预警信号。</p>
          
          <h2>如何提供帮助</h2>
          <h3>1. 倾听并表达关心</h3>
          <p>认真倾听对方的心声，表达你的关心和支持。</p>
          
          <h3>2. 鼓励寻求专业帮助</h3>
          <p>鼓励对方寻求心理咨询师或精神科医生的帮助。</p>
          
          <h3>3. 保持联系</h3>
          <p>定期与对方保持联系，让对方感受到关心和支持。</p>
        `,
        category: 'crisis',
        categoryName: '危机干预',
        subCategory: '危机识别',
        tags: ['预警', '危机', '紧急帮助'],
        author: '危机干预专家',
        createTime: '2026-06-16',
        viewCount: 678,
        likeCount: 45,
        collectCount: 23,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '6',
        title: '大学生如何做好职业规划',
        summary: '职业规划是大学生涯中非常重要的一环。本文将帮助大学生了解如何进行有效的职业规划。',
        coverImage: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=400',
        content: `
          <h2>职业规划的重要性</h2>
          <p>提前规划可以帮助我们更好地准备未来。</p>
          
          <h2>规划步骤</h2>
          <h3>1. 自我认知</h3>
          <p>了解自己的兴趣、能力和价值观。</p>
          
          <h3>2. 职业探索</h3>
          <p>研究感兴趣的职业，了解行业发展趋势。</p>
          
          <h3>3. 目标设定</h3>
          <p>制定短期和长期目标，并制定行动计划。</p>
        `,
        category: 'growth',
        categoryName: '成长发展',
        subCategory: '生涯规划',
        tags: ['职业', '规划', '大学生'],
        author: '职业规划师',
        createTime: '2026-06-15',
        viewCount: 945,
        likeCount: 62,
        collectCount: 31,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '7',
        title: '网络沉迷的危害与干预策略',
        summary: '网络沉迷已成为当代青少年面临的重要问题。本文分析网络沉迷的危害，并提供科学的干预策略。',
        coverImage: 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400',
        content: `
          <h2>网络沉迷的表现</h2>
          <p>无法控制上网时间、影响学习生活、情绪依赖网络等。</p>
          
          <h2>干预策略</h2>
          <h3>1. 培养多元兴趣爱好</h3>
          <p>发展运动、艺术等多元兴趣，减少对网络的依赖。</p>
          
          <h3>2. 限制上网时间</h3>
          <p>制定合理的上网时间，并严格执行。</p>
          
          <h3>3. 寻求社会支持</h3>
          <p>与家人、朋友多交流，获得情感支持。</p>
        `,
        category: 'hot',
        categoryName: '热点话题',
        subCategory: '网络问题',
        tags: ['网络', '沉迷', '干预'],
        author: '网瘾研究专家',
        createTime: '2026-06-14',
        viewCount: 1342,
        likeCount: 91,
        collectCount: 52,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '8',
        title: '正念练习：缓解焦虑的有效方法',
        summary: '正念练习是一种有效的缓解焦虑的方法。本文介绍几种简单的正念练习技巧。',
        coverImage: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400',
        content: `
          <h2>什么是正念</h2>
          <p>正念是一种专注于当下的练习，帮助我们减轻焦虑和压力。</p>
          
          <h2>基础练习</h2>
          <h3>1. 呼吸观察</h3>
          <p>专注于呼吸，观察气息的进出。</p>
          
          <h3>2. 身体扫描</h3>
          <p>从头到脚感受身体各部位的感觉。</p>
          
          <h3>3. 正念冥想</h3>
          <p>每天花10-15分钟进行正念冥想练习。</p>
        `,
        category: 'emotion',
        categoryName: '情绪管理',
        subCategory: '情绪调节技巧',
        tags: ['正念', '焦虑', '放松'],
        author: '正念导师',
        createTime: '2026-06-13',
        viewCount: 768,
        likeCount: 58,
        collectCount: 26,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '9',
        title: '时间管理的艺术：高效学习的秘诀',
        summary: '学会时间管理是提高学习效率的关键。本文分享实用的时间管理技巧。',
        coverImage: 'https://images.unsplash.com/photo-1506784983877-45594efa4cbe?w=400',
        content: `
          <h2>时间管理的重要性</h2>
          <p>有效的时间管理可以提高效率，减少压力。</p>
          
          <h2>实用技巧</h2>
          <h3>1. 四象限法则</h3>
          <p>将任务分为重要紧急、重要不紧急、不重要紧急、不重要不紧急四类。</p>
          
          <h3>2. 番茄工作法</h3>
          <p>25分钟专注工作，5分钟休息，循环进行。</p>
          
          <h3>3. 每日计划与复盘</h3>
          <p>每天制定计划，晚上进行复盘总结。</p>
        `,
        category: 'study',
        categoryName: '学业压力',
        subCategory: '学习方法',
        tags: ['时间管理', '学习', '效率'],
        author: '学习策略专家',
        createTime: '2026-06-12',
        viewCount: 1123,
        likeCount: 76,
        collectCount: 38,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '10',
        title: '亲子沟通技巧：架起理解的桥梁',
        summary: '良好的亲子沟通是家庭和谐的基础。本文介绍几种有效的亲子沟通技巧。',
        coverImage: 'https://images.unsplash.com/photo-1476703993599-0035a21b17a9?w=400',
        content: `
          <h2>亲子沟通的障碍</h2>
          <p>代际差异、沟通方式不当等都会影响亲子关系。</p>
          
          <h2>有效沟通技巧</h2>
          <h3>1. 积极倾听</h3>
          <p>认真听孩子说话，不打断，不急于评判。</p>
          
          <h3>2. 表达感受而非指责</h3>
          <p>用"我感到..."的方式表达，而不是"你总是..."。</p>
          
          <h3>3. 寻找共同话题</h3>
          <p>了解孩子的兴趣爱好，创造共同话题。</p>
        `,
        category: 'relation',
        categoryName: '人际关系',
        subCategory: '家庭关系',
        tags: ['亲子', '沟通', '家庭'],
        author: '家庭教育专家',
        createTime: '2026-06-11',
        viewCount: 876,
        likeCount: 63,
        collectCount: 29,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '11',
        title: '心理咨询的常见误区',
        summary: '很多人对心理咨询存在误解。本文澄清几个常见误区，帮助大家正确认识心理咨询。',
        coverImage: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=400',
        content: `
          <h2>常见误区</h2>
          <p>1. 心理咨询就是聊天</p>
          <p>2. 有问题的人才需要咨询</p>
          <p>3. 咨询一次就能解决问题</p>
          
          <h2>正确认识</h2>
          <p>心理咨询是专业帮助，可以帮助我们更好地成长。</p>
        `,
        category: 'popular',
        categoryName: '心理科普',
        subCategory: '心理健康科普',
        tags: ['心理咨询', '误区', '科普'],
        author: '心理学教授',
        createTime: '2026-06-10',
        viewCount: 654,
        likeCount: 47,
        collectCount: 21,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '12',
        title: '校园欺凌的识别与应对',
        summary: '校园欺凌是一个严重的社会问题。本文帮助家长和学生识别校园欺凌，并提供应对策略。',
        coverImage: 'https://images.unsplash.com/photo-1588072432836-e10032774350?w=400',
        content: `
          <h2>校园欺凌的形式</h2>
          <p>身体欺凌、语言欺凌、关系欺凌、网络欺凌等。</p>
          
          <h2>应对策略</h2>
          <h3>1. 勇敢说不</h3>
          <p>明确表达拒绝，不沉默忍受。</p>
          
          <h3>2. 寻求帮助</h3>
          <p>向老师、家长或专业人士寻求帮助。</p>
          
          <h3>3. 培养自信</h3>
          <p>增强自信心，建立良好的社交网络。</p>
        `,
        category: 'hot',
        categoryName: '热点话题',
        subCategory: '校园问题',
        tags: ['校园欺凌', '霸凌', '应对'],
        author: '青少年保护专家',
        createTime: '2026-06-09',
        viewCount: 1567,
        likeCount: 112,
        collectCount: 67,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '13',
        title: '睡眠质量与心理健康的关系',
        summary: '良好的睡眠对心理健康至关重要。本文探讨睡眠与心理健康的关联。',
        coverImage: 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=400',
        content: `
          <h2>睡眠的重要性</h2>
          <p>睡眠对情绪调节、记忆巩固都有重要作用。</p>
          
          <h2>改善睡眠的方法</h2>
          <h3>1. 保持规律作息</h3>
          <p>每天固定时间睡觉和起床。</p>
          
          <h3>2. 创造良好的睡眠环境</h3>
          <p>安静、黑暗、舒适的睡眠环境。</p>
          
          <h3>3. 避免睡前刺激</h3>
          <p>睡前避免看手机、喝咖啡等。</p>
        `,
        category: 'popular',
        categoryName: '心理科普',
        subCategory: '健康生活',
        tags: ['睡眠', '健康', '心理'],
        author: '睡眠研究专家',
        createTime: '2026-06-08',
        viewCount: 932,
        likeCount: 71,
        collectCount: 33,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '14',
        title: '如何培养积极的心态',
        summary: '积极的心态是面对生活挑战的重要武器。本文分享培养积极心态的方法和技巧。',
        coverImage: 'https://images.unsplash.com/photo-1499728603263-13726abce5fd?w=400',
        content: `
          <h2>积极心态的力量</h2>
          <p>积极心态可以改善人际关系，提高抗压能力。</p>
          
          <h2>培养方法</h2>
          <h3>1. 感恩练习</h3>
          <p>每天记录三件值得感恩的事。</p>
          
          <h3>2. 积极的自我对话</h3>
          <p>用积极的语言鼓励自己。</p>
          
          <h3>3. 关注解决方案</h3>
          <p>遇到问题时，专注于寻找解决方案。</p>
        `,
        category: 'growth',
        categoryName: '成长发展',
        subCategory: '心理成长',
        tags: ['积极', '心态', '成长'],
        author: '积极心理学专家',
        createTime: '2026-06-07',
        viewCount: 1089,
        likeCount: 84,
        collectCount: 41,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '15',
        title: '当心理危机发生时，我们该怎么办',
        summary: '心理危机可能发生在任何人身上。了解如何识别和处理心理危机。',
        coverImage: 'https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?w=400',
        content: `
          <h2>什么是心理危机</h2>
          <p>心理危机是指个体面临重大应激事件时的失衡状态。</p>
          
          <h2>应对步骤</h2>
          <h3>1. 识别危机信号</h3>
          <p>注意情绪、行为、言语的变化。</p>
          
          <h3>2. 提供情感支持</h3>
          <p>倾听、陪伴、表达关心。</p>
          
          <h3>3. 寻求专业帮助</h3>
          <p>联系心理咨询师或精神科医生。</p>
        `,
        category: 'crisis',
        categoryName: '危机干预',
        subCategory: '危机干预',
        tags: ['危机', '干预', '帮助'],
        author: '危机干预专家',
        createTime: '2026-06-06',
        viewCount: 743,
        likeCount: 52,
        collectCount: 24,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '16',
        title: '社交媒体对青少年心理的影响',
        summary: '社交媒体已成为青少年生活的一部分。本文分析社交媒体对青少年心理健康的影响。',
        coverImage: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=400',
        content: `
          <h2>社交媒体的双面性</h2>
          <p>社交媒体既是连接工具，也可能带来负面影响。</p>
          
          <h2>健康使用建议</h2>
          <h3>1. 控制使用时间</h3>
          <p>设定每天使用社交媒体的时间限制。</p>
          
          <h3>2. 培养批判性思维</h3>
          <p>理性看待社交媒体上的信息。</p>
          
          <h3>3. 保护个人隐私</h3>
          <p>注意个人信息安全。</p>
        `,
        category: 'hot',
        categoryName: '热点话题',
        subCategory: '数字生活',
        tags: ['社交媒体', '青少年', '影响'],
        author: '媒介心理学专家',
        createTime: '2026-06-05',
        viewCount: 1423,
        likeCount: 98,
        collectCount: 56,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '17',
        title: '人际交往中的边界感培养',
        summary: '健康的人际关系需要良好的边界感。本文帮助你理解并培养健康的边界感。',
        coverImage: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400',
        content: `
          <h2>什么是边界感</h2>
          <p>边界感是指在人际交往中对自己和他人责任的清晰认知。</p>
          
          <h2>培养方法</h2>
          <h3>1. 认识自己的需求</h3>
          <p>了解自己的情感和需求。</p>
          
          <h3>2. 学会说"不"</h3>
          <p>在适当的时候拒绝他人的不合理要求。</p>
          
          <h3>3. 尊重他人边界</h3>
          <p>理解并尊重他人的边界。</p>
        `,
        category: 'relation',
        categoryName: '人际关系',
        subCategory: '社交技巧',
        tags: ['边界', '人际', '交往'],
        author: '人际关系专家',
        createTime: '2026-06-04',
        viewCount: 812,
        likeCount: 59,
        collectCount: 27,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '18',
        title: '考试压力的心理调适方法',
        summary: '面对考试压力，除了努力学习，还需要掌握心理调适的方法。',
        coverImage: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=400',
        content: `
          <h2>压力的来源</h2>
          <p>过高期望、时间紧迫、竞争环境等都可能造成考试压力。</p>
          
          <h2>调适方法</h2>
          <h3>1. 放松训练</h3>
          <p>深呼吸、渐进性肌肉放松等技巧。</p>
          
          <h3>2. 积极心理暗示</h3>
          <p>用积极的语言鼓励自己。</p>
          
          <h3>3. 合理作息</h3>
          <p>保证充足睡眠，适度运动。</p>
        `,
        category: 'study',
        categoryName: '学业压力',
        subCategory: '考试心理',
        tags: ['考试', '压力', '调适'],
        author: '考试心理专家',
        createTime: '2026-06-03',
        viewCount: 967,
        likeCount: 73,
        collectCount: 32,
        status: 'published',
        isRecommend: true
      },
      {
        _id: '19',
        title: '青少年自我认同的探索之路',
        summary: '青少年时期是自我认同形成的关键时期。本文帮助青少年理解自我认同的重要性。',
        coverImage: 'https://images.unsplash.com/photo-1521119989659-a83eee488004?w=400',
        content: `
          <h2>自我认同的意义</h2>
          <p>自我认同是指个体对"我是谁"这个问题的清晰认知。</p>
          
          <h2>探索建议</h2>
          <h3>1. 尝试新事物</h3>
          <p>通过不同的经历了解自己。</p>
          
          <h3>2. 反思与记录</h3>
          <p>定期反思，记录自己的成长。</p>
          
          <h3>3. 寻求反馈</h3>
          <p>从他人那里获得对自己的认识。</p>
        `,
        category: 'growth',
        categoryName: '成长发展',
        subCategory: '自我发展',
        tags: ['自我认同', '青少年', '探索'],
        author: '发展心理学专家',
        createTime: '2026-06-02',
        viewCount: 845,
        likeCount: 66,
        collectCount: 30,
        status: 'published',
        isRecommend: false
      },
      {
        _id: '20',
        title: '如何帮助身边有抑郁倾向的朋友',
        summary: '当身边的朋友出现抑郁倾向时，我们应该如何提供帮助？',
        coverImage: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=400',
        content: `
          <h2>识别抑郁倾向</h2>
          <p>情绪持续低落、社交退缩、兴趣丧失等可能是信号。</p>
          
          <h2>帮助策略</h2>
          <h3>1. 倾听与陪伴</h3>
          <p>耐心倾听，给予情感支持。</p>
          
          <h3>2. 鼓励寻求专业帮助</h3>
          <p>建议对方寻求心理咨询师的帮助。</p>
          
          <h3>3. 保持长期联系</h3>
          <p>持续关心，不要因为时间久而疏远。</p>
        `,
        category: 'crisis',
        categoryName: '危机干预',
        subCategory: '危机援助',
        tags: ['抑郁', '帮助', '朋友'],
        author: '心理援助专家',
        createTime: '2026-06-01',
        viewCount: 1234,
        likeCount: 87,
        collectCount: 48,
        status: 'published',
        isRecommend: true
      }
    ]
  }
})