<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import {
  all,
  bookingStates,
  displaySlot,
  displayTime,
  isoTime,
  post,
  query,
  schoolDateTime,
  stateText,
} from '../../data/consultationApi'
import './ConsultationWorkspace.css'

const props = defineProps({ id: String })
const router = useRouter()
const route = useRoute()
const rows = ref([])
const total = ref(0)
const page = ref(1)
const keyword = ref('')
const status = ref(typeof route.query.status === 'string' ? route.query.status : '')
const detail = ref(null)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const action = ref('')
const reason = ref('')
const slotId = ref('')
const slots = ref([])
const note = ref('')
const category = ref('')
const recommendation = ref('')
const consultedAt = ref(schoolDateTime())
const followUpRequired = ref(false)
const followUpTime = ref('')
const followUpPurpose = ref('')
let sequence = 0
const actions = {
  CONFIRM: '确认预约',
  DECLINE: '拒绝预约',
  CANCEL: '取消预约',
  RESCHEDULE: '提出改约',
  COMPLETE: '完成咨询',
  NO_SHOW: '记录未到场',
}
const availableActions = computed(() => detail.value?.availableActions || [])

async function load() {
  const current = ++sequence
  busy.value = true
  error.value = ''
  try {
    if (props.id) {
      const item = await apiRequest('/staff/bookings/' + props.id)
      if (current === sequence) detail.value = item
    } else {
      const result = await query(
        '/staff/bookings',
        { keyword: keyword.value.trim(), status: status.value },
        page.value,
      )
      if (current === sequence) {
        rows.value = result.items
        total.value = result.total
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
    action.value = ''
    notice.value = ''
    page.value = 1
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

async function selectAction(next) {
  action.value = next
  reason.value = ''
  slotId.value = ''
  note.value = ''
  category.value = ''
  recommendation.value = ''
  consultedAt.value = schoolDateTime()
  followUpRequired.value = false
  followUpTime.value = ''
  followUpPurpose.value = ''
  if (next === 'RESCHEDULE') {
    try {
      slots.value = await all('/staff/slots', { status: 'OPEN' })
    } catch (exception) {
      error.value = exception.message
    }
  }
}

async function submit() {
  if (busy.value || !detail.value || !action.value) return
  const row = detail.value
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    let path = '/staff/bookings/' + row.id + '/'
    let body = { version: row.version }
    if (action.value === 'RESCHEDULE') {
      if (!slotId.value) throw new Error('请选择新的预约时段')
      path += 'reschedule'
      body = { ...body, proposedSlotId: slotId.value, reason: reason.value }
    } else if (action.value === 'COMPLETE') {
      if (!note.value.trim() || !consultedAt.value) throw new Error('请填写实际咨询时间及咨询记录')
      if (
        followUpRequired.value &&
        Boolean(followUpTime.value) !== Boolean(followUpPurpose.value.trim())
      )
        throw new Error('计划随访时请同时填写日期和目的')
      path += 'complete'
      body = {
        ...body,
        consultationNote: {
          consultedAt: isoTime(consultedAt.value),
          topicCategory: category.value || null,
          content: note.value.trim(),
          recommendation: recommendation.value || null,
        },
        followUpRequired: followUpRequired.value,
        followUp:
          followUpRequired.value && followUpTime.value
            ? { scheduledAt: isoTime(followUpTime.value), purpose: followUpPurpose.value.trim() }
            : null,
      }
    } else {
      if (['CANCEL', 'DECLINE'].includes(action.value) && !reason.value.trim())
        throw new Error('请填写处理原因')
      path += action.value.toLowerCase().replace('_', '-')
      body = { ...body, reason: reason.value || null }
    }
    detail.value = await post(path, body)
    notice.value = '预约处理成功'
    action.value = ''
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="consult-workspace">
    <p v-if="notice" class="consult-notice">{{ notice }}</p>
    <p v-if="error" class="form-error">{{ error }}</p>
    <template v-if="!id">
      <section class="list-panel">
        <form class="list-toolbar" @submit.prevent="search">
          <div class="search-box">
            <input v-model="keyword" placeholder="搜索学生、学号或咨询主题" />
          </div>
          <select v-model="status" @change="search">
            <option value="">全部状态</option>
            <option v-for="item in bookingStates" :key="item" :value="item">
              {{ stateText(item) }}
            </option>
          </select>
          <button class="secondary" :disabled="busy">搜索</button>
          <span class="result-count">共 {{ total }} 条预约</span>
        </form>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>学生</th>
                <th>咨询主题</th>
                <th>咨询时段</th>
                <th>地点</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in rows" :key="item.id">
                <td>
                  <strong>{{ item.student.name }}</strong
                  ><small class="subline">{{ item.student.studentNumber }}</small>
                </td>
                <td>{{ item.topic }}</td>
                <td>{{ displaySlot(item) }}</td>
                <td>{{ item.location }}</td>
                <td>
                  <span class="consult-badge" :data-state="item.status">{{
                    stateText(item.status)
                  }}</span>
                </td>
                <td>
                  <button class="text-button" @click="router.push('/app/bookings/' + item.id)">
                    查看详情 →
                  </button>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="6" class="empty">{{ busy ? '加载中…' : '暂无预约记录' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="consult-pagination">
          <button class="secondary" :disabled="busy || page <= 1" @click="changePage(page - 1)">
            上一页</button
          ><span>{{ page }} / {{ Math.max(1, Math.ceil(total / 20)) }}</span>
          <button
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
      <button class="back-link" @click="router.push('/app/bookings')">← 返回预约列表</button>
      <template v-if="detail">
        <section class="consult-banner">
          <div>
            <small>线下心理咨询 · {{ detail.student.studentNumber }}</small>
            <h2>{{ detail.student.name }}</h2>
            <p>{{ detail.topic }}</p>
          </div>
          <span class="consult-badge" :data-state="detail.status">{{
            stateText(detail.status)
          }}</span>
        </section>
        <div class="detail-grid">
          <section class="panel">
            <h3>预约信息</h3>
            <dl class="consult-fields">
              <dt>咨询时间</dt>
              <dd>{{ displaySlot(detail) }}</dd>
              <dt>咨询地点</dt>
              <dd>{{ detail.location }}</dd>
              <dt>联系姓名</dt>
              <dd>{{ detail.contactName }}</dd>
              <dt>联系方式</dt>
              <dd>{{ detail.contactPhone || '未填写' }}</dd>
              <dt>咨询主题</dt>
              <dd>{{ detail.preparation.topic }}</dd>
              <dt>咨询期望</dt>
              <dd>{{ detail.preparation.expectation || '未填写' }}</dd>
              <dt>备注</dt>
              <dd>{{ detail.preparation.notes || '未填写' }}</dd>
            </dl>
            <div v-if="detail.rescheduleProposal" class="consult-block">
              <h3>改约提议</h3>
              <p>
                {{ displaySlot(detail.rescheduleProposal) }} ·
                {{ detail.rescheduleProposal.location }}
              </p>
              <p>
                {{ detail.rescheduleProposal.status }} · 响应期限
                {{ displayTime(detail.rescheduleProposal.expiresAt) }}
              </p>
            </div>
            <div class="consult-block">
              <h3>学生授权对话小结</h3>
              <article v-for="item in detail.sharedArtifacts" :key="item.id" class="consult-record">
                <strong>{{ item.title }}</strong>
                <p>{{ item.consentStatus === 'ACTIVE' ? item.text : '授权已撤回' }}</p>
              </article>
              <p v-if="!detail.sharedArtifacts.length" class="muted">暂无授权小结</p>
            </div>
            <div v-if="detail.consultationNote" class="consult-block">
              <h3>咨询记录</h3>
              <p>{{ detail.consultationNote.content }}</p>
              <p>{{ detail.consultationNote.recommendation }}</p>
            </div>
            <div v-if="detail.rating" class="consult-block">
              <h3>学生评价</h3>
              <p class="consult-stars">{{ '★'.repeat(detail.rating.stars) }}</p>
              <p>{{ detail.rating.comment || '暂无文字评价' }}</p>
            </div>
            <div class="consult-block">
              <h3>预约进度</h3>
              <article v-for="event in detail.history" :key="event.id" class="consult-record">
                <strong>{{ stateText(event.toStatus) }}</strong
                ><small>{{ displayTime(event.createdAt) }}</small>
                <p v-if="event.reason">{{ event.reason }}</p>
              </article>
            </div>
          </section>
          <aside class="panel">
            <h3>预约处理</h3>
            <div class="consult-action-list">
              <button
                v-for="item in availableActions"
                :key="item"
                :class="action === item ? 'primary' : 'secondary'"
                @click="selectAction(item)"
              >
                {{ actions[item] }}
              </button>
            </div>
            <p v-if="!availableActions.length" class="muted">当前预约暂无待处理操作</p>
            <form v-if="action" class="form-grid single consult-form" @submit.prevent="submit">
              <label v-if="action === 'RESCHEDULE'"
                >候选时段<select v-model="slotId" required>
                  <option value="">请选择</option>
                  <option v-for="slot in slots" :key="slot.id" :value="slot.id">
                    {{ displaySlot(slot) }} · {{ slot.location }}
                  </option>
                </select></label
              >
              <template v-if="action === 'COMPLETE'">
                <label
                  >实际咨询时间<input v-model="consultedAt" type="datetime-local" required
                /></label>
                <label
                  >主题分类<input v-model="category" placeholder="学业压力、人际关系等"
                /></label>
                <label
                  >咨询记录<textarea v-model="note" required rows="5" maxlength="10000" />
                </label>
                <label
                  >后续建议<textarea v-model="recommendation" rows="3" maxlength="5000" />
                </label>
                <label class="consult-check"
                  ><input v-model="followUpRequired" type="checkbox" />需要进一步跟进</label
                >
                <template v-if="followUpRequired"
                  ><label
                    >计划随访时间（选填）<input
                      v-model="followUpTime"
                      type="datetime-local" /></label
                  ><label>随访目的<textarea v-model="followUpPurpose" maxlength="500" /></label
                ></template>
              </template>
              <label v-else-if="action !== 'CONFIRM'"
                >原因或备注<textarea v-model="reason" maxlength="500" />
              </label>
              <button class="primary" :disabled="busy">
                {{ busy ? '处理中…' : actions[action] }}
              </button>
            </form>
            <RouterLink
              class="secondary consult-archive-link"
              :to="'/app/students/' + detail.studentId"
              >查看学生档案 →</RouterLink
            >
          </aside>
        </div>
      </template>
      <p v-else class="state-panel">{{ busy ? '加载中…' : '预约不存在或无权查看' }}</p>
    </template>
  </div>
</template>
