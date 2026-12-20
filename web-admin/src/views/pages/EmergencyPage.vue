<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { apiRequest } from '../../data/auth'
import { emergencyStates, pageRequest, post, timeText, waitText } from '../../data/supportApi'
import BaseIcon from '../../components/BaseIcon.vue'
import './SupportWorkspace.css'

const props = defineProps({ id: String })
const router = useRouter()
const route = useRoute()
const status = ref(typeof route.query.status === 'string' ? route.query.status : '')
const page = ref(1)
const total = ref(0)
const rows = ref([])
const detail = ref(null)
const error = ref('')
const notice = ref('')
const busy = ref(false)
const action = ref('')
const note = ref('')
const transferTo = ref('')
const candidates = ref([])
const followUpRequired = ref(false)
let sequence = 0

const actionNames = {
  SUBMIT: '学生主动提交',
  CLAIM: '教师接单',
  NOTE: '记录处置',
  PROPOSE_TRANSFER: '发起移交',
  ACCEPT_TRANSFER: '确认移交',
  REJECT_TRANSFER: '拒绝移交',
  CANCEL_TRANSFER: '取消移交',
  CLOSE: '结束工单',
  ACK_TIMEOUT: '超过接收时限',
}
const processing = computed(
  () => detail.value?.isHandler && ['IN_PROGRESS', 'TRANSFERRED'].includes(detail.value?.status),
)

async function load() {
  const current = ++sequence
  busy.value = true
  error.value = ''
  try {
    if (props.id) {
      const result = await apiRequest('/staff/emergency-requests/' + props.id)
      if (current === sequence) detail.value = result
    } else {
      const result = await pageRequest(
        '/staff/emergency-requests',
        { status: status.value },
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
    page.value = 1
    detail.value = null
    notice.value = ''
    action.value = ''
    load()
  },
  { immediate: true },
)
function changePage(next) {
  page.value = next
  load()
}

async function chooseAction(next) {
  action.value = next
  note.value = ''
  transferTo.value = ''
  followUpRequired.value = false
  if (next === 'transfer') {
    try {
      candidates.value = (
        await apiRequest('/staff/emergency-requests/' + props.id + '/transfer-candidates')
      ).items
    } catch (exception) {
      error.value = exception.message
    }
  }
}
async function act(next, extra = {}) {
  if (busy.value || !detail.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const result = await post('/staff/emergency-requests/' + detail.value.id + '/' + next, {
      version: detail.value.version,
      ...extra,
    })
    action.value = ''
    notice.value = next === 'claim' ? '已接收求助' : '处理已保存'
    if (next === 'transfer-response' && extra.accept === false) {
      router.push('/app/emergency')
      return
    }
    detail.value = result
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
function submit() {
  if (!note.value.trim()) {
    error.value = '请填写处理说明'
    return
  }
  if (action.value === 'transfer') {
    if (!transferTo.value) {
      error.value = '请选择接收教师'
      return
    }
    act('transfer', { toTeacherId: transferTo.value, reason: note.value.trim() })
  } else if (action.value === 'close') {
    act('close', { note: note.value.trim(), followUpRequired: followUpRequired.value })
  } else act('notes', { note: note.value.trim() })
}
</script>
<template>
  <div class="support-workspace">
    <div class="page-head">
      <div>
        <div class="eyebrow">求助处置</div>
        <h1>紧急求助</h1>
        <p>接收学生主动提交的求助，记录处理过程与后续安排。</p>
      </div>
      <button class="secondary" :disabled="busy" @click="load">
        <BaseIcon name="activity" :size="16" /> 刷新工单
      </button>
    </div>
    <p v-if="notice" class="support-notice">{{ notice }}</p>
    <p v-if="error" class="form-error">{{ error }}</p>
    <template v-if="!id">
      <section class="list-panel">
        <div class="list-toolbar">
          <select v-model="status" @change="changePage(1)">
            <option value="">全部状态</option>
            <option v-for="(label, value) in emergencyStates" :key="value" :value="value">
              {{ label }}
            </option></select
          ><span class="result-count">共 {{ total }} 条工单</span>
        </div>
        <div class="support-queue">
          <article v-for="item in rows" :key="item.id" class="support-queue-row">
            <div class="support-icon urgent"><BaseIcon name="heart" :size="22" /></div>
            <div class="support-queue-text">
              <strong>{{ item.isHandler ? item.student.name : '学生主动求助' }}</strong>
              <p>
                {{ timeText(item.createdAt) }} ·
                {{
                  item.status === 'WAITING_ACK'
                    ? '等待 ' + waitText(item.waitingSeconds)
                    : emergencyStates[item.status]
                }}
              </p>
              <small v-if="item.escalatedAt">已超过接收时限</small
              ><small v-else-if="item.canRespondTransfer">待您确认移交</small>
            </div>
            <span class="support-badge" :data-status="item.status">{{
              emergencyStates[item.status]
            }}</span>
            <button class="secondary" @click="router.push('/app/emergency/' + item.id)">
              {{ item.canClaim ? '查看与接收' : '查看详情' }} →
            </button>
          </article>
          <p v-if="!rows.length" class="empty">{{ busy ? '加载中…' : '暂无求助工单' }}</p>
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
      ><button class="back-link" @click="router.push('/app/emergency')">← 返回求助列表</button>
      <template v-if="detail">
        <section class="support-banner urgent-banner">
          <div>
            <small>主动求助 · {{ timeText(detail.createdAt) }}</small>
            <h2>{{ detail.isHandler ? detail.student.name : '学生主动求助' }}</h2>
            <p>
              {{
                detail.status === 'WAITING_ACK'
                  ? '等待 ' + waitText(detail.waitingSeconds)
                  : '工单 ' + detail.id.slice(0, 8)
              }}
            </p>
          </div>
          <span class="support-badge" :data-status="detail.status">{{
            emergencyStates[detail.status]
          }}</span>
        </section>
        <div class="detail-grid">
          <section class="panel">
            <template v-if="detail.isHandler">
              <h3>学生联系资料</h3>
              <dl class="support-fields">
                <dt>姓名</dt>
                <dd>{{ detail.student.name }}</dd>
                <dt>学号</dt>
                <dd>{{ detail.student.studentNumber }}</dd>
                <dt>学院</dt>
                <dd>{{ detail.student.college }}</dd>
                <dt>联系电话</dt>
                <dd>{{ detail.contactPhone || '未填写' }}</dd>
                <dt>联系偏好</dt>
                <dd>{{ detail.preferredContactMethod || '未指定' }}</dd>
              </dl>
              <div class="support-block">
                <h3>求助说明</h3>
                <p>{{ detail.message || '未填写说明' }}</p>
              </div>
              <div class="support-block">
                <h3>处置记录</h3>
                <article v-for="event in detail.history" :key="event.id" class="support-record">
                  <strong>{{ actionNames[event.action] || event.action }}</strong
                  ><small>{{ timeText(event.createdAt) }}</small>
                  <p v-if="event.note">{{ event.note }}</p>
                </article>
              </div>
            </template>
            <template v-else
              ><h3>求助摘要</h3>
              <p>工单编号 {{ detail.id }}</p>
              <p>提交于 {{ timeText(detail.createdAt) }}</p>
              <p>
                {{
                  detail.canRespondTransfer
                    ? '您有一条待确认移交，接收后可查看工单资料。'
                    : '接单后即可查看学生联系方式与求助说明。'
                }}
              </p></template
            >
          </section>
          <aside class="panel">
            <h3>工单处理</h3>
            <button v-if="detail.canClaim" class="primary" :disabled="busy" @click="act('claim')">
              接收求助
            </button>
            <div v-if="detail.canRespondTransfer" class="support-actions">
              <button
                class="primary"
                :disabled="busy"
                @click="
                  act('transfer-response', { transferId: detail.pendingTransferId, accept: true })
                "
              >
                接受移交</button
              ><button
                class="secondary"
                :disabled="busy"
                @click="
                  act('transfer-response', { transferId: detail.pendingTransferId, accept: false })
                "
              >
                拒绝移交
              </button>
            </div>
            <template v-if="processing">
              <div v-if="detail.transfer" class="support-block">
                <p>等待 {{ detail.transfer.toTeacherName }} 确认移交</p>
                <button
                  class="secondary"
                  :disabled="busy"
                  @click="act('transfer-cancel', { transferId: detail.transfer.id })"
                >
                  取消移交
                </button>
              </div>
              <div class="support-actions">
                <button class="secondary" @click="chooseAction('notes')">记录处置</button
                ><button
                  v-if="!detail.transfer"
                  class="secondary"
                  @click="chooseAction('transfer')"
                >
                  移交教师</button
                ><button v-if="!detail.transfer" class="primary" @click="chooseAction('close')">
                  结束工单
                </button>
              </div>
              <form v-if="action" class="form-grid single" @submit.prevent="submit">
                <label v-if="action === 'transfer'"
                  >接收教师<select v-model="transferTo" required>
                    <option value="">请选择教师</option>
                    <option v-for="item in candidates" :key="item.id" :value="item.id">
                      {{ item.name }}
                    </option>
                  </select></label
                >
                <label
                  >{{
                    action === 'close'
                      ? '处置结论'
                      : action === 'transfer'
                        ? '移交原因'
                        : '处置过程'
                  }}<textarea
                    v-model="note"
                    rows="5"
                    :maxlength="action === 'transfer' ? 500 : 2000"
                    required
                  />
                </label>
                <label v-if="action === 'close'" class="support-check"
                  ><input v-model="followUpRequired" type="checkbox" />安排进一步跟进</label
                >
                <button class="primary" :disabled="busy">提交处理</button>
              </form>
            </template>
            <template v-if="detail.status === 'CLOSED' && detail.isHandler"
              ><p class="muted">该工单已结束。</p>
              <RouterLink class="secondary" :to="'/app/students/' + detail.studentId"
                >查看学生档案 →</RouterLink
              ></template
            >
          </aside>
        </div>
      </template>
      <p v-else class="state-panel">{{ busy ? '加载中…' : '工单不存在或无权查看' }}</p>
    </template>
  </div>
</template>
