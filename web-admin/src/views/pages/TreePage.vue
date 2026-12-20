<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { apiRequest, mediaUrl, session } from '../../data/auth'
import { statusLabel } from '../../data/business'
import './TreePage.css'

const props = defineProps({ id: String })
const router = useRouter()
const query = ref('')
const status = ref('ALL')
const reason = ref('')
const error = ref('')
const rows = ref([])
const post = ref(null)
const total = ref(0)
const allCount = ref(0)
const visibleCount = ref(0)
const pendingCount = ref(0)
const page = ref(1)
const pageSize = 20
const busy = ref(false)
let objectUrls = []

function clearImages() {
  objectUrls.forEach(URL.revokeObjectURL)
  objectUrls = []
}

async function loadImages(images) {
  clearImages()
  const urls = await Promise.all(
    images.map(async (image) => {
      try {
        const access = await apiRequest('/media/' + image.mediaId + '/access')
        const url = mediaUrl(access.url)
        if (!access.requiresAuthorization) return url
        const response = await fetch(url, {
          headers: { Authorization: 'Bearer ' + session.user.accessToken },
        })
        if (!response.ok) return null
        const localUrl = URL.createObjectURL(await response.blob())
        objectUrls.push(localUrl)
        return localUrl
      } catch {
        return null
      }
    }),
  )
  return urls.filter(Boolean)
}

onUnmounted(clearImages)

async function run(action) {
  if (busy.value) return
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
  if (query.value.trim()) params.set('keyword', query.value.trim())
  if (status.value !== 'ALL') params.set('status', status.value)
  const [result, all, visible, pending] = await Promise.all([
    apiRequest('/admin/tree-posts?' + params),
    apiRequest('/admin/tree-posts?pageSize=1'),
    apiRequest('/admin/tree-posts?status=VISIBLE&pageSize=1'),
    apiRequest('/admin/content-reports?status=PENDING&pageSize=1'),
  ])
  rows.value = result.items.map((item) => ({ ...item, author: item.authorName }))
  total.value = result.total
  allCount.value = all.total
  visibleCount.value = visible.total
  pendingCount.value = pending.total
}

async function loadDetail() {
  const id = props.id
  const [item, replies, reports] = await Promise.all([
    apiRequest('/admin/tree-posts/' + id),
    apiRequest('/admin/tree-posts/' + id + '/replies?pageSize=100'),
    apiRequest('/admin/content-reports?postId=' + id + '&pageSize=100'),
  ])
  if (props.id !== id) return
  const imageUrls = await loadImages(item.images || [])
  if (props.id !== id) return
  post.value = {
    ...item,
    author: item.authorName,
    replies: replies.items,
    reports: reports.items,
    history: item.moderationHistory || [],
    imageUrls,
  }
}

function search() {
  page.value = 1
  run(loadList)
}

function changePage(next) {
  page.value = next
  run(loadList)
}

watch(
  () => props.id,
  () => {
    clearImages()
    post.value = null
    reason.value = ''
    if (props.id) run(loadDetail)
    else search()
  },
  { immediate: true },
)

function moderate(target, nextStatus) {
  run(async () => {
    if (!reason.value.trim()) throw new Error('请填写处理原因。')
    if (target.targetType) {
      await apiRequest('/admin/content-reports/' + target.id + '/resolve', {
        method: 'POST',
        body: { version: target.version, reason: reason.value, result: nextStatus },
      })
    } else {
      const path = target.postId ? '/admin/tree-replies/' : '/admin/tree-posts/'
      const action = nextStatus === 'HIDDEN' ? 'hide' : 'restore'
      await apiRequest(path + target.id + '/' + action, {
        method: 'POST',
        body: { version: target.version, reason: reason.value },
      })
    }
    reason.value = ''
    await loadDetail()
  })
}
</script>

<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">社区运营</div>
      <h1>树洞管理</h1>
      <p>处理帖子、回复与举报，维护校园交流环境。</p>
    </div>
  </div>
  <template v-if="!id">
    <div class="tree-metrics">
      <div class="panel">
        <span>全部帖子</span><strong>{{ allCount }}</strong>
      </div>
      <div class="panel">
        <span>公开帖子</span><strong>{{ visibleCount }}</strong>
      </div>
      <div class="panel">
        <span>待处理举报</span><strong>{{ pendingCount }}</strong>
      </div>
    </div>
    <div class="list-panel">
      <div class="list-toolbar">
        <div class="search-box">
          <input v-model="query" placeholder="搜索内容、标签" @keyup.enter="search" />
        </div>
        <select v-model="status" @change="search">
          <option value="ALL">全部状态</option>
          <option v-for="item in ['VISIBLE', 'HIDDEN', 'DELETED']" :key="item" :value="item">
            {{ statusLabel(item) }}
          </option></select
        ><button class="secondary" :disabled="busy" @click="search">搜索</button>
      </div>
      <div class="tree-list">
        <article v-for="item in rows" :key="item.id" class="tree-post">
          <div class="tree-post-head">
            <strong>{{ item.author }}</strong><span
              class="badge"
              :class="item.status === 'VISIBLE' ? 'green' : 'orange'"
              >{{ statusLabel(item.status) }}</span
            >
          </div>
          <p>{{ item.content }}</p>
          <div class="tree-post-foot">
            <span
              >{{ item.tags.join(' · ') }} · {{ item.replyCount }} 条回复 ·
              {{ item.reportCount }} 条举报</span
            ><button class="text-button" @click="router.push(`/app/tree/${item.id}`)">
              查看详情 →
            </button>
          </div>
        </article>
        <p v-if="!rows.length" class="empty">{{ busy ? '加载中…' : '暂无符合条件的帖子' }}</p>
        <p v-if="error" class="form-error">{{ error }}</p>
        <div class="tree-pagination">
          <button class="secondary" :disabled="busy || page <= 1" @click="changePage(page - 1)">
            上一页</button
          ><span>第 {{ page }} / {{ Math.max(1, Math.ceil(total / pageSize)) }} 页</span
          ><button
            class="secondary"
            :disabled="busy || page * pageSize >= total"
            @click="changePage(page + 1)"
          >
            下一页
          </button>
        </div>
      </div>
    </div>
  </template>
  <template v-else-if="post">
    <button class="back-link" @click="router.push('/app/tree')">← 返回列表</button>
    <div class="detail-grid">
      <section class="panel">
        <div class="tree-post-head">
          <h3>{{ post.author }}</h3>
          <span class="badge green">{{ statusLabel(post.status) }}</span>
        </div>
        <small>{{ new Date(post.createdAt).toLocaleString('zh-CN') }}</small>
        <p class="tree-content">{{ post.content }}</p>
        <div v-if="post.imageUrls.length" class="tree-images">
          <img v-for="url in post.imageUrls" :key="url" :src="url" alt="帖子图片" />
        </div>
        <div class="detail-block">
          <h3>回复 {{ post.replies.length }}</h3>
          <article v-for="reply in post.replies" :key="reply.id" class="tree-reply">
            <p>{{ reply.content }}</p>
            <span class="badge">{{ statusLabel(reply.status) }}</span><button
              v-if="reply.status !== 'DELETED'"
              class="text-button"
              @click="moderate(reply, reply.status === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE')"
            >
              {{ reply.status === 'VISIBLE' ? '隐藏回复' : '恢复回复' }}
            </button>
          </article>
        </div>
        <div class="detail-block">
          <h3>举报记录</h3>
          <article v-for="report in post.reports" :key="report.id" class="tree-reply">
            <p>{{ report.reason }} · {{ statusLabel(report.status) }}</p>
            <template v-if="['PENDING', 'PROCESSING'].includes(report.status)"
              ><button class="secondary" @click="moderate(report, 'RESOLVED')">处理举报</button
              ><button class="text-button" @click="moderate(report, 'DISMISSED')">
                驳回
              </button></template
            >
          </article>
          <p v-if="!post.reports.length">暂无举报</p>
        </div>
      </section>
      <aside class="panel">
        <h3>内容处理</h3>
        <label class="form-grid single"
          >处理原因<textarea v-model="reason" placeholder="填写本次处理的原因" />
        </label>
        <p v-if="error" class="form-error">{{ error }}</p>
        <button
          v-if="post.status !== 'DELETED'"
          class="primary"
          @click="moderate(post, post.status === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE')"
        >
          {{ post.status === 'VISIBLE' ? '隐藏帖子' : '恢复帖子' }}
        </button>
        <div class="detail-block">
          <h3>操作记录</h3>
          <p v-for="event in post.history" :key="event.id">
            {{ event.action }} · {{ event.actor }}<br />{{ event.reason }}
          </p>
          <p v-if="!post.history.length">暂无操作记录</p>
        </div>
      </aside>
    </div>
  </template>
  <div v-else class="state-panel">帖子不存在</div>
</template>
