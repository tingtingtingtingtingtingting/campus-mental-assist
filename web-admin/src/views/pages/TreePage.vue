<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { data, persist } from '../../data/store'
import { session } from '../../data/auth'
import { statusLabel } from '../../data/business'
import './TreePage.css'

const props = defineProps({ id: String })
const router = useRouter()
const query = ref('')
const status = ref('ALL')
const reason = ref('')
const error = ref('')
const rows = computed(() =>
  data.tree.filter(
    (post) =>
      (status.value === 'ALL' || post.status === status.value) &&
      `${post.content} ${post.tags.join(' ')}`.includes(query.value),
  ),
)
const post = computed(() => data.tree.find((item) => item.id === props.id))
const pendingCount = computed(
  () =>
    data.tree.flatMap((item) => item.reports).filter((item) => item.status === 'PENDING').length,
)

function moderate(target, nextStatus) {
  error.value = ''
  if (!reason.value.trim()) {
    error.value = '请填写处理原因。'
    return
  }
  if (target.status === 'DELETED') return
  target.status = nextStatus
  post.value.history.unshift({
    id: `moderation_${Date.now()}`,
    targetId: target.id,
    status: nextStatus,
    reason: reason.value.trim(),
    actor: session.user.name,
    createdAt: new Date().toISOString(),
  })
  reason.value = ''
  persist()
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
        <span>全部帖子</span><strong>{{ data.tree.length }}</strong>
      </div>
      <div class="panel">
        <span>公开帖子</span
        ><strong>{{ data.tree.filter((item) => item.status === 'VISIBLE').length }}</strong>
      </div>
      <div class="panel">
        <span>待处理举报</span><strong>{{ pendingCount }}</strong>
      </div>
    </div>
    <div class="list-panel">
      <div class="list-toolbar">
        <div class="search-box"><input v-model="query" placeholder="搜索内容、标签" /></div>
        <select v-model="status">
          <option value="ALL">全部状态</option>
          <option v-for="item in ['VISIBLE', 'HIDDEN', 'DELETED']" :key="item" :value="item">
            {{ statusLabel(item) }}
          </option>
        </select>
      </div>
      <div class="tree-list">
        <article v-for="item in rows" :key="item.id" class="tree-post">
          <div class="tree-post-head">
            <strong>{{ item.author }}</strong
            ><span class="badge" :class="item.status === 'VISIBLE' ? 'green' : 'orange'">{{
              statusLabel(item.status)
            }}</span>
          </div>
          <p>{{ item.content }}</p>
          <div class="tree-post-foot">
            <span
              >{{ item.tags.join(' · ') }} · {{ item.replies.length }} 条回复 ·
              {{ item.reports.length }} 条举报</span
            ><button class="text-button" @click="router.push(`/app/tree/${item.id}`)">
              查看详情 →
            </button>
          </div>
        </article>
        <p v-if="!rows.length" class="empty">暂无符合条件的帖子</p>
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
        <div class="detail-block">
          <h3>回复 {{ post.replies.length }}</h3>
          <article v-for="reply in post.replies" :key="reply.id" class="tree-reply">
            <p>{{ reply.content }}</p>
            <span class="badge">{{ statusLabel(reply.status) }}</span
            ><button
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
            {{ statusLabel(event.status) }} · {{ event.actor }}<br />{{ event.reason }}
          </p>
          <p v-if="!post.history.length">暂无操作记录</p>
        </div>
      </aside>
    </div>
  </template>
  <div v-else class="state-panel">帖子不存在</div>
</template>
