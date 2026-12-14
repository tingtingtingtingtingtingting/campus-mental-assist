// pages/post/postKnowledge/postKnowledge.js
const db = require('../../../utils/localData')
const app = getApp()

// 分类配置（一级分类）
const CATEGORIES = [
  { value: 'all', name: '全部', icon: '📚', color: '#667eea' },
  { value: 'emotion', name: '情绪管理', icon: '😊', color: '#f093fb' },
  { value: 'study', name: '学业压力', icon: '📖', color: '#4facfe' },
  { value: 'relation', name: '人际关系', icon: '👥', color: '#43e97b' },
  { value: 'popular', name: '心理科普', icon: '💡', color: '#fa709a' },
  { value: 'crisis', name: '危机干预', icon: '🆘', color: '#ff6b6b' },
  { value: 'growth', name: '成长发展', icon: '🌱', color: '#a8edea' },
  { value: 'hot', name: '热点话题', icon: '🔥', color: '#ffecd2' }
]

// 分类名称映射
const CATEGORY_NAMES = {
  'all': '全部内容',
  'emotion': '情绪管理',
  'study': '学业压力',
  'relation': '人际关系',
  'popular': '心理科普',
  'crisis': '危机干预',
  'growth': '成长发展',
  'hot': '热点话题'
}

// 搜索防抖定时器
let searchTimer = null

Page({
  data: {
    // 分类列表
    categories: CATEGORIES,
    
    // 当前选中的分类
    selectedCategory: 'all',
    
    // 当前分类名称
    currentCategoryName: '全部内容',
    
    // 搜索关键词
    searchKeyword: '',
    
    // 是否正在搜索
    isSearching: false,
    
    // 推荐列表
    recommendList: [],
    
    // 文章列表
    articleList: [],
    
    // 是否加载中
    isLoading: false,
    
    // 是否下拉刷新中
    isRefreshing: false,
    
    // 没有更多数据
    noMoreData: false,
    
    // 分页参数
    pageSize: 10,
    currentPage: 0
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // 获取传入的分类参数
    if (options.category) {
      this.setData({
        selectedCategory: options.category,
        currentCategoryName: CATEGORY_NAMES[options.category] || '全部内容'
      })
    }
    
    // 初始化加载数据
    this.loadRecommendData()
    this.loadArticleData(true)
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    this.loadRecommendData()
    this.loadArticleData(true)
  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {
    this.setData({ isRefreshing: true })
    this.loadRecommendData()
    this.loadArticleData(true)
  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {
    if (!this.data.noMoreData && !this.data.isLoading) {
      this.loadArticleData(false)
    }
  },

  /**
   * 加载推荐数据（热门推荐）
   */
  loadRecommendData() {
    db.collection('knowledge')
      .where({
        status: 'published'
      })
      .orderBy('createdAt', 'desc')
      .limit(5)
      .get()
      .then(res => {
        const source = (res.data || []).length ? res.data : this.getMockRecommendData()
        const recommendList = source.map(item => this.normalizeArticle(item)).slice(0, 5)
        this.setData({ recommendList })
      })
      .catch(err => {
        console.error('加载推荐数据失败', err)
        // 使用示例数据
        this.setData({
          recommendList: this.getMockRecommendData()
        })
      })
  },

  /**
   * 加载文章列表数据
   * @param {boolean} isRefresh - 是否刷新（true=重新加载，false=加载更多）
   */
  loadArticleData(isRefresh = true) {
    if (this.data.isLoading) return
    
    this.setData({ isLoading: true })
    
    // 如果是刷新，重置分页
    if (isRefresh) {
      this.setData({
        currentPage: 0,
        noMoreData: false
      })
    }
    
    const { selectedCategory, searchKeyword, pageSize, currentPage } = this.data
    
    // 构建查询条件
    let query = db.collection('knowledge').where({
      status: 'published'
    })

    if (searchKeyword) {
      query = query.where({
        title: db.RegExp({
          regexp: searchKeyword,
          options: 'i'
        })
      })
    }

    query
      .orderBy('createdAt', 'desc')
      .skip(currentPage * pageSize)
      .limit(pageSize)
      .get()
      .then(res => {
        const source = (res.data || []).length ? res.data : this.getMockArticleData()
        let newList = source.map(item => this.normalizeArticle(item))

        if (selectedCategory !== 'all') {
          newList = newList.filter(item => item.category === selectedCategory)
        }
        if (searchKeyword) {
          const keyword = searchKeyword.toLowerCase()
          newList = newList.filter(item => `${item.title} ${item.summary} ${item.tags.join(' ')}`.toLowerCase().includes(keyword))
        }
        
        // 更新数据
        if (isRefresh) {
          this.setData({
            articleList: newList
          })
        } else {
          this.setData({
            articleList: [...this.data.articleList, ...newList]
          })
        }
        
        // 判断是否还有更多数据
        this.setData({
          noMoreData: newList.length < pageSize,
          currentPage: currentPage + 1
        })
        
        // 停止下拉刷新
        if (this.data.isRefreshing) {
          this.setData({ isRefreshing: false })
          wx.stopPullDownRefresh()
        }
        
        this.setData({ isLoading: false, isSearching: false })
      })
      .catch(err => {
        console.error('加载文章列表失败', err)
        
        // 使用示例数据（当数据库无数据时）
        const mockData = this.getMockArticleData()
        let filteredData = mockData
        
        // 根据分类筛选
        if (this.data.selectedCategory !== 'all') {
          filteredData = mockData.filter(item => this.normalizeArticle(item).category === this.data.selectedCategory)
        }
        
        // 根据关键词搜索
        if (this.data.searchKeyword) {
          const keyword = this.data.searchKeyword.toLowerCase()
          filteredData = filteredData.filter(item => 
            item.title.toLowerCase().includes(keyword) ||
            item.summary.toLowerCase().includes(keyword) ||
            item.tags.some(tag => tag.toLowerCase().includes(keyword))
          )
        }
        
        filteredData = filteredData.map(item => this.normalizeArticle(item))
        if (isRefresh) {
          this.setData({ articleList: filteredData })
        }
        
        this.setData({
          noMoreData: true,
          isLoading: false,
          isRefreshing: false,
          isSearching: false
        })
        wx.stopPullDownRefresh()
      })
  },

  normalizeArticle(item) {
    const rawCategory = item.category || item.tag || 'popular'
    const category = CATEGORIES.some(entry => entry.value === rawCategory) ? rawCategory : 'popular'
    return {
      ...item,
      coverImage: item.coverImage || item.img || '',
      summary: item.summary || item.description || '暂无摘要',
      createTime: this.formatDate(item.createTime || item.create_time || item.createdAt),
      category,
      categoryName: CATEGORY_NAMES[category] || '心理科普',
      tags: item.tags || (item.tag ? [item.tag] : []),
      author: item.author || item.author_name || '心晴校园',
      viewCount: Number(item.viewCount || 0),
      likeCount: Number(item.likeCount || 0),
      commentCount: Number(item.commentCount || 0),
      isRecommend: item.isRecommend !== false
    }
  },

  /**
   * 分类切换事件
   */
  onCategoryChange(e) {
    const category = e.currentTarget.dataset.category
    if (category === this.data.selectedCategory) return
    
    this.setData({
      selectedCategory: category,
      currentCategoryName: CATEGORY_NAMES[category] || '全部内容',
      searchKeyword: ''
    })
    
    this.loadArticleData(true)
  },

  /**
   * 搜索框输入事件（动态搜索）
   */
  onSearchInput(e) {
    const keyword = e.detail.value
    
    // 更新搜索关键词
    this.setData({
      searchKeyword: keyword,
      isSearching: keyword.length > 0 // 显示搜索状态
    })
    
    // 清除之前的定时器
    if (searchTimer) {
      clearTimeout(searchTimer)
    }
    
    // 防抖处理：300ms后执行搜索
    if (keyword.length > 0) {
      searchTimer = setTimeout(() => {
        this.loadArticleData(true)
      }, 300)
    } else {
      // 清空搜索词时重新加载
      this.loadArticleData(true)
    }
  },

  /**
   * 搜索确认事件
   */
  onSearch() {
    // 清除定时器并立即搜索
    if (searchTimer) {
      clearTimeout(searchTimer)
    }
    this.loadArticleData(true)
  },

  /**
   * 清除搜索
   */
  onClearSearch() {
    this.setData({
      searchKeyword: '',
      isSearching: false
    })
    this.loadArticleData(true)
  },

  /**
   * 查看更多推荐
   */
  viewMoreRecommend() {
    wx.showToast({
      title: '查看更多推荐内容',
      icon: 'none'
    })
  },

  /**
   * 跳转到详情页
   */
  goToDetail(e) {
    const id = e.currentTarget.dataset.id
    console.log('【跳转参数】来源元素:', e.currentTarget)
    console.log('【跳转参数】data-id:', e.currentTarget.dataset)
    console.log('【跳转参数】文章ID:', id)
    
    if (id) {
      wx.navigateTo({
        url: `/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=${id}`,
        success: () => {
          console.log('【跳转成功】已跳转到详情页')
        },
        fail: (err) => {
          console.error('【跳转失败】', err)
        }
      })
    } else {
      console.error('【跳转错误】ID为空，无法跳转')
      wx.showToast({
        title: '无法打开文章',
        icon: 'none'
      })
    }
  },

  /**
   * 用户反馈
   */
  onFeedBack() {
    wx.showModal({
      title: '内容反馈',
      content: '感谢您的反馈！我们会根据用户需求不断完善心理百科内容。',
      showCancel: false,
      confirmText: '知道了'
    })
  },

  /**
   * 格式化日期
   */
  formatDate(date) {
    if (!date) return ''
    
    const d = new Date(date)
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    
    return `${year}-${month}-${day}`
  },

  /**
   * 获取示例推荐数据（使用实际文章ID）
   */
  getMockRecommendData() {
    return [
      {
        _id: '1',
        title: '考试焦虑怎么办？心理老师来支招',
        coverImage: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=400',
        viewCount: 1256
      },
      {
        _id: '2',
        title: '学会情绪调节，做情绪的主人',
        coverImage: 'https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400',
        viewCount: 982
      },
      {
        _id: '4',
        title: '青少年抑郁的识别与应对',
        coverImage: 'https://images.unsplash.com/photo-1493836512294-502baa1986e2?w=400',
        viewCount: 1102
      }
    ]
  },

  /**
   * 获取示例文章数据（20条完整数据）
   */
  getMockArticleData() {
    return [
      // 情绪管理类
      {
        _id: '1',
        title: '考试焦虑怎么办？心理老师来支招',
        summary: '考试是学生学习过程中不可避免的环节，但过度焦虑会影响发挥。本文将介绍几种有效的缓解考试焦虑的方法。',
        coverImage: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=400',
        category: 'study',
        categoryName: '学业压力',
        tags: ['考试', '焦虑', '学习技巧'],
        author: '心理老师王老师',
        createTime: '2026-06-20',
        viewCount: 1256,
        likeCount: 89,
        commentCount: 23,
        isRecommend: true
      },
      {
        _id: '2',
        title: '学会情绪调节，做情绪的主人',
        summary: '情绪是人对客观事物的态度体验和行为反应。学会调节情绪，对青少年的心理健康至关重要。',
        coverImage: 'https://images.unsplash.com/photo-1544027993-37dbfe43562a?w=400',
        category: 'emotion',
        categoryName: '情绪管理',
        tags: ['情绪', '调节', '心理健康'],
        author: '心理咨询师李老师',
        createTime: '2026-06-19',
        viewCount: 982,
        likeCount: 67,
        commentCount: 15,
        isRecommend: true
      },
      {
        _id: '3',
        title: '如何与室友建立良好的宿舍关系',
        summary: '宿舍是大学生活的重要组成部分，良好的宿舍关系能让大学生活更加愉快。本文分享几个建立良好宿舍关系的技巧。',
        coverImage: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400',
        category: 'relation',
        categoryName: '人际关系',
        tags: ['宿舍', '人际', '大学生活'],
        author: '学生辅导员张老师',
        createTime: '2026-06-18',
        viewCount: 856,
        likeCount: 54,
        commentCount: 31,
        isRecommend: false
      },
      {
        _id: '4',
        title: '青少年抑郁的识别与应对',
        summary: '青少年抑郁是一个需要高度重视的心理健康问题。了解抑郁的表现，学会识别和应对，对保护青少年心理健康非常重要。',
        coverImage: 'https://images.unsplash.com/photo-1493836512294-502baa1986e2?w=400',
        category: 'popular',
        categoryName: '心理科普',
        tags: ['抑郁', '青少年', '心理健康'],
        author: '精神科医生刘医生',
        createTime: '2026-06-17',
        viewCount: 1102,
        likeCount: 78,
        commentCount: 42,
        isRecommend: true
      },
      {
        _id: '5',
        title: '识别自伤自杀信号的预警指南',
        summary: '了解自伤自杀的预警信号，及时伸出援手，可能挽救一个生命。本文介绍常见的预警信号及如何提供帮助。',
        coverImage: 'https://images.unsplash.com/photo-1489824904134-891ab64532f1?w=400',
        category: 'crisis',
        categoryName: '危机干预',
        tags: ['预警', '危机', '紧急帮助'],
        author: '危机干预专家',
        createTime: '2026-06-16',
        viewCount: 678,
        likeCount: 45,
        commentCount: 12,
        isRecommend: false
      },
      {
        _id: '6',
        title: '大学生如何做好职业规划',
        summary: '职业规划是大学生涯中非常重要的一环。本文将帮助大学生了解如何进行有效的职业规划。',
        coverImage: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=400',
        category: 'growth',
        categoryName: '成长发展',
        tags: ['职业', '规划', '大学生'],
        author: '职业规划师',
        createTime: '2026-06-15',
        viewCount: 945,
        likeCount: 62,
        commentCount: 28,
        isRecommend: false
      },
      {
        _id: '7',
        title: '网络沉迷的危害与干预策略',
        summary: '网络沉迷已成为当代青少年面临的重要问题。本文分析网络沉迷的危害，并提供科学的干预策略。',
        coverImage: 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400',
        category: 'hot',
        categoryName: '热点话题',
        tags: ['网络', '沉迷', '干预'],
        author: '网瘾研究专家',
        createTime: '2026-06-14',
        viewCount: 1342,
        likeCount: 91,
        commentCount: 56,
        isRecommend: true
      },
      {
        _id: '8',
        title: '正念练习：缓解焦虑的有效方法',
        summary: '正念练习是一种有效的缓解焦虑的方法。本文介绍几种简单的正念练习技巧，帮助你在日常生活中保持平静。',
        coverImage: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400',
        category: 'emotion',
        categoryName: '情绪管理',
        tags: ['正念', '焦虑', '放松'],
        author: '正念导师',
        createTime: '2026-06-13',
        viewCount: 768,
        likeCount: 58,
        commentCount: 19,
        isRecommend: false
      },
      {
        _id: '9',
        title: '时间管理的艺术：高效学习的秘诀',
        summary: '学会时间管理是提高学习效率的关键。本文分享实用的时间管理技巧，帮助你更好地安排学习和生活。',
        coverImage: 'https://images.unsplash.com/photo-1506784983877-45594efa4cbe?w=400',
        category: 'study',
        categoryName: '学业压力',
        tags: ['时间管理', '学习', '效率'],
        author: '学习策略专家',
        createTime: '2026-06-12',
        viewCount: 1123,
        likeCount: 76,
        commentCount: 34,
        isRecommend: true
      },
      {
        _id: '10',
        title: '亲子沟通技巧：架起理解的桥梁',
        summary: '良好的亲子沟通是家庭和谐的基础。本文介绍几种有效的亲子沟通技巧，帮助改善家庭关系。',
        coverImage: 'https://images.unsplash.com/photo-1476703993599-0035a21b17a9?w=400',
        category: 'relation',
        categoryName: '人际关系',
        tags: ['亲子', '沟通', '家庭'],
        author: '家庭教育专家',
        createTime: '2026-06-11',
        viewCount: 876,
        likeCount: 63,
        commentCount: 41,
        isRecommend: false
      },
      {
        _id: '11',
        title: '心理咨询的常见误区',
        summary: '很多人对心理咨询存在误解。本文澄清几个常见误区，帮助大家正确认识心理咨询的作用。',
        coverImage: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=400',
        category: 'popular',
        categoryName: '心理科普',
        tags: ['心理咨询', '误区', '科普'],
        author: '心理学教授',
        createTime: '2026-06-10',
        viewCount: 654,
        likeCount: 47,
        commentCount: 23,
        isRecommend: false
      },
      {
        _id: '12',
        title: '校园欺凌的识别与应对',
        summary: '校园欺凌是一个严重的社会问题。本文帮助家长和学生识别校园欺凌，并提供应对策略。',
        coverImage: 'https://images.unsplash.com/photo-1588072432836-e10032774350?w=400',
        category: 'hot',
        categoryName: '热点话题',
        tags: ['校园欺凌', '霸凌', '应对'],
        author: '青少年保护专家',
        createTime: '2026-06-09',
        viewCount: 1567,
        likeCount: 112,
        commentCount: 67,
        isRecommend: true
      },
      {
        _id: '13',
        title: '睡眠质量与心理健康的关系',
        summary: '良好的睡眠对心理健康至关重要。本文探讨睡眠与心理健康的关联，并提供改善睡眠的建议。',
        coverImage: 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=400',
        category: 'popular',
        categoryName: '心理科普',
        tags: ['睡眠', '健康', '心理'],
        author: '睡眠研究专家',
        createTime: '2026-06-08',
        viewCount: 932,
        likeCount: 71,
        commentCount: 29,
        isRecommend: false
      },
      {
        _id: '14',
        title: '如何培养积极的心态',
        summary: '积极的心态是面对生活挑战的重要武器。本文分享培养积极心态的方法和技巧。',
        coverImage: 'https://images.unsplash.com/photo-1499728603263-13726abce5fd?w=400',
        category: 'growth',
        categoryName: '成长发展',
        tags: ['积极', '心态', '成长'],
        author: '积极心理学专家',
        createTime: '2026-06-07',
        viewCount: 1089,
        likeCount: 84,
        commentCount: 38,
        isRecommend: true
      },
      {
        _id: '15',
        title: '当心理危机发生时，我们该怎么办',
        summary: '心理危机可能发生在任何人身上。了解如何识别和处理心理危机，可以在关键时刻帮助自己和他人。',
        coverImage: 'https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?w=400',
        category: 'crisis',
        categoryName: '危机干预',
        tags: ['危机', '干预', '帮助'],
        author: '危机干预专家',
        createTime: '2026-06-06',
        viewCount: 743,
        likeCount: 52,
        commentCount: 18,
        isRecommend: false
      },
      {
        _id: '16',
        title: '社交媒体对青少年心理的影响',
        summary: '社交媒体已成为青少年生活的一部分。本文分析社交媒体对青少年心理健康的影响，并提供健康使用建议。',
        coverImage: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=400',
        category: 'hot',
        categoryName: '热点话题',
        tags: ['社交媒体', '青少年', '影响'],
        author: '媒介心理学专家',
        createTime: '2026-06-05',
        viewCount: 1423,
        likeCount: 98,
        commentCount: 52,
        isRecommend: true
      },
      {
        _id: '17',
        title: '人际交往中的边界感培养',
        summary: '健康的人际关系需要良好的边界感。本文帮助你理解并培养健康的边界感，提升人际交往质量。',
        coverImage: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400',
        category: 'relation',
        categoryName: '人际关系',
        tags: ['边界', '人际', '交往'],
        author: '人际关系专家',
        createTime: '2026-06-04',
        viewCount: 812,
        likeCount: 59,
        commentCount: 27,
        isRecommend: false
      },
      {
        _id: '18',
        title: '考试压力的心理调适方法',
        summary: '面对考试压力，除了努力学习，还需要掌握心理调适的方法。本文介绍几种有效的压力管理技巧。',
        coverImage: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=400',
        category: 'study',
        categoryName: '学业压力',
        tags: ['考试', '压力', '调适'],
        author: '考试心理专家',
        createTime: '2026-06-03',
        viewCount: 967,
        likeCount: 73,
        commentCount: 31,
        isRecommend: true
      },
      {
        _id: '19',
        title: '青少年自我认同的探索之路',
        summary: '青少年时期是自我认同形成的关键时期。本文帮助青少年理解自我认同的重要性，并提供探索建议。',
        coverImage: 'https://images.unsplash.com/photo-1521119989659-a83eee488004?w=400',
        category: 'growth',
        categoryName: '成长发展',
        tags: ['自我认同', '青少年', '探索'],
        author: '发展心理学专家',
        createTime: '2026-06-02',
        viewCount: 845,
        likeCount: 66,
        commentCount: 35,
        isRecommend: false
      },
      {
        _id: '20',
        title: '如何帮助身边有抑郁倾向的朋友',
        summary: '当身边的朋友出现抑郁倾向时，我们应该如何提供帮助？本文提供实用的帮助策略和注意事项。',
        coverImage: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=400',
        category: 'crisis',
        categoryName: '危机干预',
        tags: ['抑郁', '帮助', '朋友'],
        author: '心理援助专家',
        createTime: '2026-06-01',
        viewCount: 1234,
        likeCount: 87,
        commentCount: 44,
        isRecommend: true
      }
    ]
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {
    
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {
    // 清除搜索定时器
    if (searchTimer) {
      clearTimeout(searchTimer)
    }
  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {
    // 清除搜索定时器
    if (searchTimer) {
      clearTimeout(searchTimer)
    }
  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {
    return {
      title: '心理百科 - 心晴校园',
      path: '/pages/post/postKnowledge/postKnowledge',
      imageUrl: '/images/share-knowledge.png'
    }
  }
})
