<script setup>
import './ArticlePage.css'
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
const route = useRoute(),
  router = useRouter()
const keyword = ref(''),
  status = ref('全部状态'),
  draft = ref({}),
  preview = ref(false),
  commentFilter = ref('全部评论')
const article = ref(null)
const rows = ref([])
const comments = ref([])
const reports = ref([])
const reason = ref('')
const error = ref('')
const busy = ref(false)
const page = ref(1)
const total = ref(0)
const pageSize = 20
const statusNames = { DRAFT: '草稿', PUBLISHED: '已发布', OFFLINE: '已下架' }
const typeNames = { ARTICLE: '心理文章', KNOWLEDGE: '心理知识' }
const statusCodes = { 草稿: 'DRAFT', 已发布: 'PUBLISHED', 已下架: 'OFFLINE' }

function view(item) {
  return {
    ...item,
    type: typeNames[item.type],
    status: statusNames[item.status],
    author: item.authorName,
    updated: new Date(item.updatedAt).toLocaleDateString('zh-CN'),
    views: item.viewCount,
    likes: item.likeCount,
    favorites: item.bookmarkCount,
    comments: item.commentCount,
    body: item.content,
    tagText: (item.tags || []).join('、'),
  }
}

async function run(action) {
  busy.value = true
  error.value = ''
  try {
    await action()
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}

async function loadList() {
  const params = new URLSearchParams({ page: String(page.value), pageSize: String(pageSize) })
  if (keyword.value.trim()) params.set('keyword', keyword.value.trim())
  if (statusCodes[status.value]) params.set('status', statusCodes[status.value])
  const result = await apiRequest('/staff/articles?' + params)
  rows.value = result.items.map(view)
  total.value = result.total
}

async function loadComments(id) {
  if (!id || id === 'new') return
  const params = new URLSearchParams({ pageSize: '100' })
  if (commentFilter.value === '公开') params.set('status', 'VISIBLE')
  if (commentFilter.value === '已隐藏') params.set('status', 'HIDDEN')
  const [list, reportList] = await Promise.all([
    apiRequest('/staff/articles/' + id + '/comments?' + params),
    apiRequest('/staff/article-content-reports?articleId=' + id + '&pageSize=100'),
  ])
  if (route.params.id !== id) return
  comments.value = list.items
  reports.value = reportList.items
}

function changePage(next) {
  page.value = next
  run(loadList)
}

function search() {
  changePage(1)
}

function emptyDraft() {
  return {
    title: '',
    summary: '',
    body: '',
    type: '心理文章',
    category: '',
    tagText: '',
    featured: false,
    status: '草稿',
  }
}
watch(
  () => route.params.id,
  () => {
    const id = route.params.id
    article.value = null
    draft.value = emptyDraft()
    comments.value = []
    reports.value = []
    preview.value = false
    reason.value = ''
    run(async () => {
      if (!id) {
        page.value = 1
        await loadList()
      } else if (id !== 'new') {
        const item = await apiRequest('/staff/articles/' + id)
        if (route.params.id !== id) return
        article.value = view(item)
        draft.value = { ...article.value }
        await loadComments(id)
      }
    })
  },
  { immediate: true },
)
watch(commentFilter, () => run(() => loadComments(route.params.id)))
function save(nextStatus) {
  run(async () => {
    const current = article.value
    if (nextStatus === '已下架') {
      if (!reason.value.trim()) throw new Error('请填写下架原因')
      await apiRequest('/staff/articles/' + current.id + '/offline', {
        method: 'POST',
        body: { version: current.version, reason: reason.value },
      })
    } else {
      const item = draft.value
      if (!item.title.trim() || !item.summary.trim() || !item.category.trim())
        throw new Error('请填写标题、摘要和分类')
      if (nextStatus === '已发布' && !item.body.trim()) throw new Error('请填写正文')
      const body = {
        title: item.title,
        summary: item.summary,
        category: item.category,
        type: item.type === '心理知识' ? 'KNOWLEDGE' : 'ARTICLE',
        tags: [
          ...new Set(
            item.tagText
              .split(/[、,，]/)
              .map((x) => x.trim())
              .filter(Boolean),
          ),
        ],
        featured: item.featured,
        content: item.body,
        contentFormat: 'MARKDOWN',
        coverMediaId: item.coverMediaId || null,
      }
      const result = await apiRequest(
        current ? '/staff/articles/' + current.id : '/staff/articles',
        {
          method: current ? 'PATCH' : 'POST',
          body: current ? { ...body, version: current.version } : body,
        },
      )
      article.value = view(result)
      if (nextStatus === '已发布' && result.status !== 'PUBLISHED') {
        await apiRequest('/staff/articles/' + result.id + '/publish', {
          method: 'POST',
          body: { version: result.version },
        })
      }
    }
    router.push('/app/articles')
  })
}

function uploadCover(event) {
  const file = event.target.files?.[0]
  if (!file) return
  run(async () => {
    const body = new FormData()
    body.append('file', file)
    body.append('purpose', 'ARTICLE_IMAGE')
    const item = await apiRequest('/media', { method: 'POST', body })
    draft.value.coverMediaId = item.id
  })
}

function moderate(item) {
  run(async () => {
    if (!reason.value.trim()) throw new Error('请填写处理原因')
    const action = item.status === 'VISIBLE' ? 'hide' : 'restore'
    await apiRequest('/staff/article-comments/' + item.id + '/' + action, {
      method: 'POST',
      body: { version: item.version, reason: reason.value },
    })
    reason.value = ''
    await loadComments(article.value.id)
    article.value = view(await apiRequest('/staff/articles/' + article.value.id))
  })
}

function resolve(item, result) {
  run(async () => {
    if (!reason.value.trim()) throw new Error('请填写处理原因')
    await apiRequest('/staff/article-content-reports/' + item.id + '/resolve', {
      method: 'POST',
      body: { version: item.version, reason: reason.value, result },
    })
    reason.value = ''
    await loadComments(article.value.id)
  })
}
</script>
<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">内容管理</div>
      <h1>文章管理</h1>
      <p>编辑文章与心理知识，查看小程序互动统计。</p>
    </div>
    <button v-if="!route.params.id" class="primary" @click="router.push('/app/articles/new')">
      ＋ 新建文章
    </button>
  </div>
  <p v-if="error" class="form-error">{{ error }}</p>
  <template v-if="!route.params.id"
    ><div class="list-panel">
      <div class="list-toolbar">
        <div class="search-box">
          <span>⌕</span
          ><input v-model="keyword" placeholder="搜索文章标题或摘要" @keyup.enter="search" />
        </div>
        <select v-model="status" @change="search">
          <option>全部状态</option>
          <option>草稿</option>
          <option>已发布</option>
          <option>已下架</option></select
        ><button class="secondary" :disabled="busy" @click="search">搜索</button
        ><span class="result-count">共 {{ total }} 篇</span>
      </div>
      <div class="article-list">
        <article v-for="item in rows" :key="item.id" class="article-row">
          <div class="article-cover">▤</div>
          <div class="article-info">
            <div>
              <span class="badge green">{{ item.type }}</span><span class="badge gray">{{
                item.status
              }}</span>
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.summary }}</p>
            <small
              >{{ item.category }} · {{ item.author || '当前老师' }} · 更新于
              {{ item.updated }}</small
            >
            <div class="article-stats">
              <span>阅读 {{ item.views }}</span
              ><span>点赞 {{ item.likes }}</span
              ><span>收藏 {{ item.favorites }}</span
              ><span>评论 {{ item.comments }}</span>
            </div>
          </div>
          <button class="secondary" @click="router.push(`/app/articles/${item.id}`)">
            编辑与详情 →
          </button>
        </article>
        <p v-if="!rows.length" class="empty">{{ busy ? '加载中…' : '暂无文章' }}</p>
      </div>
      <div class="content-pagination">
        <button class="secondary" :disabled="busy || page <= 1" @click="changePage(page - 1)">
          上一页
        </button>
        <span>第 {{ page }} / {{ Math.max(1, Math.ceil(total / pageSize)) }} 页</span>
        <button
          class="secondary"
          :disabled="busy || page * pageSize >= total"
          @click="changePage(page + 1)"
        >
          下一页
        </button>
      </div>
    </div></template
  ><template v-else-if="route.params.id === 'new' || article"
    ><button class="back-link" @click="router.push('/app/articles')">← 返回文章列表</button>
    <div v-if="article" class="article-stat-grid">
      <div
        v-for="x in [
          ['阅读', article.views],
          ['点赞', article.likes],
          ['收藏', article.favorites],
          ['评论', article.comments],
        ]"
        :key="x[0]"
      >
        <strong>{{ x[1] }}</strong><span>{{ x[0] }}</span>
      </div>
    </div>
    <div class="detail-grid">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>{{ preview ? '文章预览' : '文章编辑' }}</h3>
            <p>标题、摘要和正文将用于学生端展示</p>
          </div>
          <button class="secondary" @click="preview = !preview">
            {{ preview ? '返回编辑' : '预览正文' }}
          </button>
        </div>
        <div v-if="preview" class="article-preview">
          <h2>{{ draft.title || '文章标题' }}</h2>
          <p>{{ draft.summary || '文章摘要' }}</p>
          <div>{{ draft.body || '正文内容' }}</div>
        </div>
        <div v-else class="form-grid single">
          <label>文章标题<input v-model="draft.title" placeholder="请输入文章标题" /></label
          ><label
            >文章摘要<textarea v-model="draft.summary" placeholder="概括文章内容"></textarea></label
          ><label
            >类型<select v-model="draft.type">
              <option>心理文章</option>
              <option>心理知识</option>
            </select></label
          ><label>分类<input v-model="draft.category" placeholder="例如：压力管理" /></label
          ><label>标签<input v-model="draft.tagText" placeholder="以顿号或逗号分隔" /></label>
          <label class="content-checkbox"
            ><input v-model="draft.featured" type="checkbox" />设为精选</label
          >
          <label
            >封面图片<input type="file" accept="image/*" @change="uploadCover" /><small
              v-if="draft.coverMediaId"
              >已上传封面
              <button class="text-button" @click="draft.coverMediaId = null">移除</button></small
            ></label
          >
          <label
            >正文<textarea
              v-model="draft.body"
              class="body-editor"
              placeholder="支持 Markdown 内容"
            ></textarea>
          </label>
        </div>
        <div class="drawer-actions">
          <button class="secondary" :disabled="busy" @click="save('草稿')">
            {{ article?.status === '已发布' ? '保存修改' : '保存草稿' }}</button><button
            class="primary"
            :disabled="busy"
            @click="save('已发布')"
          >
            发布文章</button
          ><button
            v-if="article?.status === '已发布'"
            class="danger-button"
            :disabled="busy"
            @click="save('已下架')"
          >
            下架文章
          </button>
        </div>
      </section>
      <aside class="panel">
        <h3>评论管理</h3>
        <label class="form-grid single"
          >处理原因<textarea v-model="reason" placeholder="填写评论、举报或文章下架原因" />
        </label>
        <select v-model="commentFilter">
          <option>全部评论</option>
          <option>公开</option>
          <option>已隐藏</option>
        </select>
        <article v-for="item in comments" :key="item.id" class="content-comment">
          <strong>{{ item.authorDisplayName }}</strong>
          <p>{{ item.content }}</p>
          <span class="badge">{{
            item.status === 'VISIBLE' ? '公开' : item.status === 'HIDDEN' ? '已隐藏' : '已删除'
          }}</span>
          <button
            v-if="item.status !== 'DELETED'"
            class="text-button"
            :disabled="busy"
            @click="moderate(item)"
          >
            {{ item.status === 'VISIBLE' ? '隐藏评论' : '恢复评论' }}
          </button>
        </article>
        <p v-if="!comments.length" class="muted">暂无评论</p>
        <div class="detail-block">
          <h3>举报记录</h3>
          <article v-for="item in reports" :key="item.id" class="content-comment">
            <p>{{ item.reason }} · {{ item.targetSummary }}</p>
            <small>{{ item.status }}</small>
            <div v-if="['PENDING', 'PROCESSING'].includes(item.status)">
              <button class="secondary" :disabled="busy" @click="resolve(item, 'RESOLVED')">
                处理
              </button>
              <button class="text-button" :disabled="busy" @click="resolve(item, 'DISMISSED')">
                驳回
              </button>
            </div>
          </article>
          <p v-if="!reports.length" class="muted">暂无举报</p>
        </div>
      </aside>
    </div></template
  >
  <div v-else class="state-panel">
    <h2>无法查看这篇文章</h2>
    <p>文章不存在，或当前账号没有访问权限。</p>
    <RouterLink class="secondary" to="/app/articles">返回文章列表</RouterLink>
  </div>
</template>
