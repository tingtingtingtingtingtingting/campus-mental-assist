<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import {
  all,
  displaySlot,
  displayTime,
  isoTime,
  patch,
  post,
  query,
  stateText,
} from '../../data/consultationApi'
import './ConsultationWorkspace.css'
const props = defineProps({ id: String })
const router = useRouter()
const rows = ref([])
const total = ref(0)
const page = ref(1)
const keyword = ref('')
const archive = ref(null)
const tab = ref('bookings')
const error = ref('')
const notice = ref('')
const busy = ref(false)
const reason = ref('')
const activeCase = ref('')
const scheduledAt = ref('')
const purpose = ref('')
const editingNote = ref(null)
const noteReason = ref('')
let sequence = 0

async function load() {
  const current = ++sequence
  busy.value = true
  error.value = ''
  try {
    if (!props.id) {
      const result = await query('/staff/students', { keyword: keyword.value.trim() }, page.value)
      if (current === sequence) {
        rows.value = result.items
        total.value = result.total
      }
      return
    }
    const id = props.id
    const detail = await apiRequest('/staff/students/' + id + '/archive')
    const [bookings, notes, cases, tasks] = await Promise.all([
      all('/staff/bookings', { studentId: id }),
      all('/staff/students/' + id + '/consultation-notes'),
      all('/staff/follow-up-cases', { studentId: id }),
      all('/staff/followups', { studentId: id }),
    ])
    if (current === sequence) {
      archive.value = { student: detail.student, bookings, notes, cases, tasks }
      activeCase.value = cases.find((item) => item.status === 'OPEN')?.id || ''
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
    archive.value = null
    editingNote.value = null
    reason.value = ''
    page.value = 1
    tab.value = 'bookings'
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
async function run(operation, message) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    await operation()
    notice.value = message
    reason.value = ''
    await load()
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
function openCase() {
  run(async () => {
    if (!reason.value.trim()) throw new Error('请填写启动跟进的原因')
    await post('/staff/follow-up-cases', { studentId: props.id, reason: reason.value.trim() })
    tab.value = 'followups'
  }, '已启动跟进')
}
function closeCase(item) {
  run(async () => {
    if (!reason.value.trim()) throw new Error('请填写结束跟进原因')
    await post('/staff/follow-up-cases/' + item.id + '/close', {
      version: item.version,
      closeReason: reason.value.trim(),
    })
  }, '已结束跟进')
}
function addTask() {
  run(async () => {
    if (!activeCase.value || !scheduledAt.value || !purpose.value.trim())
      throw new Error('请选择跟进并填写随访时间、目的')
    await post('/staff/followups', {
      caseId: activeCase.value,
      scheduledAt: isoTime(scheduledAt.value),
      purpose: purpose.value.trim(),
    })
    scheduledAt.value = ''
    purpose.value = ''
  }, '随访任务已安排')
}
function editNote(item) {
  editingNote.value = { ...item }
  noteReason.value = ''
}
function saveNote() {
  run(async () => {
    const item = editingNote.value
    if (!noteReason.value.trim() || !item.content.trim()) throw new Error('请填写记录及修改原因')
    await patch('/staff/consultation-notes/' + item.id, {
      version: item.version,
      topicCategory: item.topicCategory,
      content: item.content,
      recommendation: item.recommendation,
      reason: noteReason.value.trim(),
    })
    editingNote.value = null
  }, '咨询记录已更新')
}
</script>
<template>
  <div class="consult-workspace">
    <p v-if="error" class="form-error">{{ error }}</p>
    <p v-if="notice" class="consult-notice">{{ notice }}</p>
    <template v-if="!id">
      <section class="list-panel">
        <form class="list-toolbar" @submit.prevent="search">
          <div class="search-box"><input v-model="keyword" placeholder="搜索学生姓名或学号" /></div>
          <button class="secondary" :disabled="busy">搜索</button><span>共 {{ total }} 名学生</span>
        </form>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>学生</th>
                <th>学院与年级</th>
                <th>最近咨询</th>
                <th>预约状态</th>
                <th>跟进状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in rows" :key="item.studentId">
                <td>
                  <strong>{{ item.name }}</strong
                  ><small class="subline">{{ item.studentNumber }}</small>
                </td>
                <td>{{ item.college }} · {{ item.grade }}</td>
                <td>{{ displayTime(item.lastConsultedAt) }}</td>
                <td>
                  {{ item.latestBookingStatus ? stateText(item.latestBookingStatus) : '暂无预约' }}
                </td>
                <td>
                  <span class="consult-badge" :data-state="item.activeCaseId ? 'OPEN' : 'CLOSED'">{{
                    item.activeCaseId ? '跟进中' : '暂无活动跟进'
                  }}</span>
                </td>
                <td>
                  <button
                    class="text-button"
                    @click="router.push('/app/students/' + item.studentId)"
                  >
                    查看档案 →
                  </button>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="6" class="empty">
                  {{ busy ? '加载中…' : '暂无本人负责或预约的学生' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="consult-pagination">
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
    <template v-else>
      <button class="back-link" @click="router.push('/app/students')">← 返回档案列表</button>
      <template v-if="archive">
        <section class="consult-banner">
          <div>
            <small>{{ archive.student.studentNumber }} · {{ archive.student.college }}</small>
            <h2>{{ archive.student.name }}</h2>
            <p>
              {{ archive.student.grade }} · 最近咨询
              {{ displayTime(archive.student.lastConsultedAt) }}
            </p>
          </div>
          <RouterLink class="secondary" :to="'/app/emotions/' + id">查看情绪变化</RouterLink>
        </section>
        <div class="consult-summary-grid">
          <article class="panel">
            <strong>{{ archive.bookings.length }}</strong
            ><span>咨询预约</span>
          </article>
          <article class="panel">
            <strong>{{ archive.notes.length }}</strong
            ><span>咨询记录</span>
          </article>
          <article class="panel">
            <strong>{{ archive.tasks.length }}</strong
            ><span>随访任务</span>
          </article>
        </div>
        <div class="detail-grid">
          <section class="panel">
            <div class="detail-tabs">
              <button
                v-for="item in [
                  ['bookings', '预约记录'],
                  ['notes', '咨询记录'],
                  ['followups', '随访进展'],
                ]"
                :key="item[0]"
                :class="{ active: tab === item[0] }"
                @click="tab = item[0]"
              >
                {{ item[1] }}
              </button>
            </div>
            <template v-if="tab === 'bookings'"
              ><RouterLink
                v-for="item in archive.bookings"
                :key="item.id"
                class="consult-record consult-record-link"
                :to="'/app/bookings/' + item.id"
                ><strong>{{ item.topic }}</strong
                ><span class="consult-badge" :data-state="item.status">{{
                  stateText(item.status)
                }}</span>
                <p>{{ displaySlot(item) }} · {{ item.location }}</p></RouterLink
              >
              <p v-if="!archive.bookings.length" class="muted">暂无预约记录</p></template
            >
            <template v-else-if="tab === 'notes'">
              <article v-for="item in archive.notes" :key="item.id" class="consult-record">
                <strong>{{ item.topicCategory || '心理咨询' }}</strong
                ><small>{{ displayTime(item.consultedAt) }}</small>
                <p>{{ item.content }}</p>
                <p v-if="item.recommendation">后续建议：{{ item.recommendation }}</p>
                <button class="text-button" @click="editNote(item)">修改记录</button>
              </article>
              <p v-if="!archive.notes.length" class="muted">暂无咨询记录</p>
              <form
                v-if="editingNote"
                class="form-grid single consult-form"
                @submit.prevent="saveNote"
              >
                <label>主题分类<input v-model="editingNote.topicCategory" /></label
                ><label
                  >咨询记录<textarea
                    v-model="editingNote.content"
                    maxlength="10000"
                    required
                  /></label
                ><label
                  >后续建议<textarea v-model="editingNote.recommendation" maxlength="5000" /></label
                ><label>修改原因<textarea v-model="noteReason" required maxlength="500" /></label>
                <div class="consult-action-list">
                  <button class="primary" :disabled="busy">保存记录</button
                  ><button type="button" class="secondary" @click="editingNote = null">取消</button>
                </div>
              </form>
            </template>
            <template v-else
              ><article v-for="item in archive.cases" :key="item.id" class="consult-record">
                <strong>{{ item.status === 'OPEN' ? '跟进中' : '已结束' }}</strong
                ><small>{{ displayTime(item.openedAt) }}</small>
                <p>{{ item.reason }}</p>
                <p v-if="item.closeReason">{{ item.closeReason }}</p>
                <button v-if="item.status === 'OPEN'" class="text-button" @click="closeCase(item)">
                  结束跟进
                </button>
              </article>
              <RouterLink
                v-for="item in archive.tasks"
                :key="item.id"
                class="consult-record consult-record-link"
                :to="'/app/followups/' + item.id"
                ><strong>{{ item.purpose }}</strong
                ><span class="consult-badge" :data-state="item.status">{{
                  stateText(item.status, 'followups')
                }}</span>
                <p>{{ displayTime(item.scheduledAt) }} · {{ item.result || '' }}</p></RouterLink
              >
              <p v-if="!archive.cases.length" class="muted">暂无随访记录</p></template
            >
          </section>
          <aside class="panel">
            <h3>跟进安排</h3>
            <label class="form-grid single"
              >启动或结束原因<textarea v-model="reason" maxlength="500" /></label
            ><button v-if="!activeCase" class="primary" :disabled="busy" @click="openCase">
              启动进一步跟进</button
            ><template v-else
              ><p class="muted">该学生当前有活动跟进。</p>
              <form class="form-grid single consult-form" @submit.prevent="addTask">
                <label>随访时间<input v-model="scheduledAt" type="datetime-local" required /></label
                ><label>随访目的<textarea v-model="purpose" maxlength="500" required /></label
                ><button class="primary" :disabled="busy">安排随访</button>
              </form></template
            >
          </aside>
        </div>
      </template>
      <p v-else class="state-panel">{{ busy ? '加载中…' : '学生档案不存在或无权查看' }}</p>
    </template>
  </div>
</template>
