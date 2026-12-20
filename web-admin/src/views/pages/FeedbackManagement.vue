<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import { feedbackStates, pageRequest, post, timeText } from '../../data/supportApi'
import './SupportWorkspace.css'

const props = defineProps({ id: String })
const router = useRouter()
const rows = ref([])
const detail = ref(null)
const counts = ref({ total: 0, pending: 0, processing: 0, resolved: 0 })
const keyword = ref('')
const status = ref('')
const page = ref(1)
const total = ref(0)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const reply = ref('')
let sequence = 0
async function load() {
  const current = ++sequence
  busy.value = true
  error.value = ''
  try {
    if (props.id) {
      const item = await apiRequest('/admin/feedback/' + props.id)
      if (current === sequence) {
        detail.value = item
        reply.value = item.reply || ''
      }
    } else {
      const [result, summary] = await Promise.all([
        pageRequest(
          '/admin/feedback',
          { keyword: keyword.value.trim(), status: status.value },
          page.value,
        ),
        apiRequest('/admin/management-summary'),
      ])
      if (current === sequence) {
        rows.value = result.items
        total.value = result.total
        counts.value = summary.feedbackCounts
      }
    }
  } catch (exception) {
    if (current === sequence) error.value = exception.message
  } finally {
    if (current === sequence) busy.value = false
  }
}
watch(
  () => props.id,
  () => {
    detail.value = null
    page.value = 1
    notice.value = ''
    load()
  },
  { immediate: true },
)
function search() {
  page.value = 1
  load()
}
function changePage(next) {
  page.value = next
  load()
}
async function act(action) {
  if (busy.value || !detail.value) return
  if (action === 'resolve' && !reply.value.trim()) {
    error.value = '请填写处理回复'
    return
  }
  busy.value = true
  error.value = ''
  try {
    detail.value = await post('/admin/feedback/' + detail.value.id + '/' + action, {
      version: detail.value.version,
      reply: reply.value.trim() || null,
    })
    notice.value = action === 'resolve' ? '反馈处理完成' : '反馈处理进度已保存'
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
const labels = { SUBMIT: '学生提交', PROCESS: '开始处理', RESOLVE: '处理完成' }
</script>
<template>
  <div class="support-workspace">
    <div class="page-head">
      <div>
        <div class="eyebrow">服务运营</div>
        <h1>问题反馈</h1>
        <p>查看学生提出的建议和问题，记录处理回复。</p>
      </div>
      <button class="secondary" :disabled="busy" @click="load">刷新</button>
    </div>
    <p v-if="error" class="form-error">{{ error }}</p>
    <p v-if="notice" class="support-notice">{{ notice }}</p>
    <template v-if="!id">
      <div class="support-metrics">
        <article
          v-for="item in [
            ['全部反馈', counts.total],
            ['待处理', counts.pending],
            ['处理中', counts.processing],
            ['已处理', counts.resolved],
          ]"
          :key="item[0]"
          class="panel"
        >
          <span>{{ item[0] }}</span
          ><strong>{{ item[1] }}</strong>
        </article>
      </div>
      <section class="list-panel">
        <form class="list-toolbar" @submit.prevent="search">
          <div class="search-box"><input v-model="keyword" placeholder="搜索问题标题或描述" /></div>
          <select v-model="status" @change="search">
            <option value="">全部状态</option>
            <option v-for="(label, value) in feedbackStates" :key="value" :value="value">
              {{ label }}
            </option></select
          ><button class="secondary" :disabled="busy">搜索</button><span>共 {{ total }} 条</span>
        </form>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>反馈标题</th>
                <th>学生</th>
                <th>提交时间</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in rows" :key="item.id">
                <td>
                  <strong>{{ item.title || '问题反馈' }}</strong
                  ><small class="subline support-truncate">{{ item.content }}</small>
                </td>
                <td>{{ item.studentName }}</td>
                <td>{{ timeText(item.createdAt) }}</td>
                <td>
                  <span class="support-badge" :data-status="item.status">{{
                    feedbackStates[item.status]
                  }}</span>
                </td>
                <td>
                  <button class="text-button" @click="router.push('/app/feedback/' + item.id)">
                    查看详情 →
                  </button>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="5" class="empty">{{ busy ? '加载中…' : '暂无反馈记录' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="support-pagination">
          <button class="secondary" :disabled="busy || page <= 1" @click="changePage(page - 1)">
            上一页</button
          ><span>{{ page }} / {{ Math.max(1, Math.ceil(total / 20)) }}</span
          ><button
            class="secondary"
            :disabled="busy || page * 20 >= total"
            @click="changePage(page + 1)"
          >
            下一页
          </button>
        </div>
      </section>
    </template>
    <template v-else
      ><button class="back-link" @click="router.push('/app/feedback')">← 返回反馈列表</button>
      <template v-if="detail"
        ><section class="support-banner">
          <div>
            <small>{{ detail.studentName }} · {{ timeText(detail.createdAt) }}</small>
            <h2>{{ detail.title || '问题反馈' }}</h2>
          </div>
          <span class="support-badge" :data-status="detail.status">{{
            feedbackStates[detail.status]
          }}</span>
        </section>
        <div class="detail-grid">
          <section class="panel">
            <h3>反馈内容</h3>
            <p class="support-copy">{{ detail.content || '未填写正文' }}</p>
            <dl class="support-fields">
              <dt>学号</dt>
              <dd>{{ detail.studentNumber }}</dd>
              <dt>学院</dt>
              <dd>{{ detail.college }}</dd>
              <dt>类型</dt>
              <dd>{{ detail.type || '未分类' }}</dd>
              <dt>联系方式</dt>
              <dd>{{ detail.contactPhone || '未填写' }}</dd>
            </dl>
            <div class="support-block">
              <h3>处理历史</h3>
              <article v-for="(item, index) in detail.history" :key="index" class="support-record">
                <strong>{{ labels[item.action] || item.action }}</strong
                ><small>{{ timeText(item.createdAt) }}</small>
                <p>{{ item.reply }}</p>
              </article>
            </div>
          </section>
          <aside class="panel">
            <h3>公开回复</h3>
            <label class="form-grid single"
              >回复给学生<textarea
                v-model="reply"
                rows="5"
                maxlength="2000"
                :readonly="detail.status === 'RESOLVED'"
              />
            </label>
            <div v-if="detail.status !== 'RESOLVED'" class="support-actions">
              <button class="secondary" :disabled="busy" @click="act('process')">标记处理中</button
              ><button class="primary" :disabled="busy" @click="act('resolve')">完成处理</button>
            </div>
            <p v-else class="muted">已完成处理。</p>
          </aside>
        </div>
      </template>
      <p v-else class="state-panel">{{ busy ? '加载中…' : '反馈不存在' }}</p></template
    >
  </div>
</template>
