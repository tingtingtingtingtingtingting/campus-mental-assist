<script setup>
import './CollectionPage.css'
import { computed, ref, toRaw, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { data, updateItem, addItem, persist } from '../../data/store'
import { session } from '../../data/auth'
import { canReadRecord } from '../../data/permissions'
import { statusLabel, timeRange, isAvailable, dateKey } from '../../data/business'
import {
  applyBooking,
  bookingActions,
  closeFollowUp,
  scheduleFollowUp,
} from '../../data/consultations'
const props = defineProps({ section: String, id: String, embedded: Boolean })
const route = useRoute(),
  router = useRouter()
const config = {
  bookings: {
    title: '咨询预约',
    desc: '处理预约准备单、授权材料和状态流转。',
    fields: [
      ['student', '学生'],
      ['teacher', '负责老师'],
      ['time', '预约时间'],
      ['location', '咨询地点'],
      ['status', '状态'],
    ],
  },
  students: {
    title: '学生档案',
    desc: '仅展示当前账号有权查看的业务资料。',
    fields: [
      ['name', '学生'],
      ['number', '学号'],
      ['teacher', '负责老师'],
      ['last', '最近咨询'],
      ['status', '状态'],
    ],
  },
  emergency: {
    title: '紧急求助',
    desc: '优先响应学生主动求助，并记录接单与处置。',
    fields: [
      ['id', '求助编号'],
      ['createdAt', '发起时间'],
      ['waiting', '等待时长'],
      ['status', '状态'],
    ],
  },
  notifications: {
    title: '通知中心',
    desc: '查看预约、求助与随访消息。',
    fields: [
      ['title', '事项'],
      ['type', '类型'],
      ['created', '时间'],
      ['status', '状态'],
    ],
  },
  followups: {
    title: '咨询随访',
    desc: '记录计划、联系情况与后续安排。',
    fields: [
      ['student', '学生'],
      ['teacher', '负责人'],
      ['date', '计划日期'],
      ['result', '最近记录'],
      ['status', '状态'],
    ],
  },
  feedback: {
    title: '问题反馈',
    desc: '查看学生提交的使用反馈。',
    fields: [
      ['type', '类型'],
      ['content', '内容摘要'],
      ['created', '提交时间'],
      ['handler', '处理人'],
      ['status', '状态'],
    ],
  },
  accounts: {
    title: '学生管理',
    desc: '维护学生账号与基础资料。',
    fields: [
      ['name', '姓名'],
      ['number', '学号'],
      ['college', '学院'],
      ['grade', '年级'],
      ['lastLogin', '最近登录'],
      ['status', '状态'],
    ],
  },
  teachers: {
    title: '教师管理',
    desc: '维护教师账号、预约能力和求助接收组。',
    fields: [
      ['name', '姓名'],
      ['number', '工号'],
      ['specialty', '擅长领域'],
      ['bookings', '预约量'],
      ['status', '状态'],
    ],
  },
}
const meta = computed(() => config[props.section] || config.bookings)
const query = ref(''),
  status = ref(route.query.status || '全部状态'),
  form = ref({}),
  formError = ref(''),
  reason = ref(''),
  action = ref(''),
  tab = ref('概览')
const row = computed(() =>
  data[props.section]?.find((x) => x.id === props.id && canReadRecord(props.section, x)),
)
const selectedSlot = ref('')
const followUp = ref(false)
const followUpDate = ref(dateKey(1))
const followUpPurpose = ref('')
const transferTeacher = ref('')
const candidateSlots = computed(() =>
  data.schedule.filter((item) => item.teacherId === row.value?.teacherId && isAvailable(item)),
)
const ownEmergency = computed(() => row.value?.handlerTeacherId === session.user?.teacherId)
const studentCases = computed(() =>
  data.followUpCases.filter(
    (item) => item.studentId === row.value?.id && item.teacherId === session.user?.teacherId,
  ),
)
const note = computed(() =>
  data.consultationNotes.find(
    (item) => item.bookingId === row.value?.id && item.teacherId === session.user?.teacherId,
  ),
)
function display(item, field) {
  if (field === 'status' && props.section === 'students')
    return data.followUpCases.some(
      (entry) =>
        entry.studentId === item.id &&
        entry.teacherId === session.user?.teacherId &&
        entry.status === 'OPEN',
    )
      ? '跟进中'
      : '无进行中跟进'
  if (field === 'status') return statusLabel(item.status, props.section)
  if (field === 'time') return timeRange(item)
  if (field === 'date' && item.scheduledAt) return item.scheduledAt.slice(0, 10)
  if (field === 'createdAt') return new Date(item.createdAt).toLocaleString('zh-CN')
  if (field === 'waiting')
    return item.status === 'WAITING_ACK'
      ? `${Math.max(0, Math.floor((Date.now() - Date.parse(item.createdAt)) / 60000))} 分钟`
      : '已接收'
  if (field === 'emergencyReceiver') return item.emergencyReceiver ? '接收组成员' : '未加入'
  return item[field] ?? '—'
}
const rows = computed(() =>
  (data[props.section] || []).filter(
    (x) =>
      canReadRecord(props.section, x) &&
      (!query.value ||
        meta.value.fields.some(([field]) => String(display(x, field)).includes(query.value))) &&
      (status.value === '全部状态' ||
        x.status === status.value ||
        display(x, 'status') === status.value),
  ),
)
const statuses = computed(() => [
  ...new Set(
    (data[props.section] || [])
      .filter((item) => canReadRecord(props.section, item))
      .map((item) => (props.section === 'students' ? display(item, 'status') : item.status)),
  ),
])
const studentBookings = computed(() =>
  data.bookings.filter(
    (item) => item.studentId === row.value?.id && canReadRecord('bookings', item),
  ),
)
const studentFollowups = computed(() =>
  data.followups.filter(
    (item) => item.studentId === row.value?.id && canReadRecord('followups', item),
  ),
)
watch(
  row,
  (x) => {
    form.value = x ? structuredClone(toRaw(x)) : {}
    formError.value = ''
    reason.value = ''
    action.value = ''
    tab.value = '概览'
  },
  { immediate: true },
)
function back() {
  router.push(`/app/${props.section}`)
}
function open(id) {
  router.push(`/app/${props.section}/${id}`)
}
function save() {
  formError.value = ''
  if (['accounts', 'teachers'].includes(props.section)) {
    if (!form.value.name?.trim() || !form.value.number?.trim()) {
      formError.value = '请填写姓名和学号或工号'
      return
    }
    if (
      data[props.section].some(
        (item) => item.id !== row.value?.id && item.number === form.value.number.trim(),
      )
    ) {
      formError.value = '该学号或工号已存在'
      return
    }
  }
  if (!row.value) {
    const id = `${props.section}_${Date.now()}`
    addItem(props.section, {
      ...form.value,
      id,
      status: '正常',
      ...(props.section === 'teachers'
        ? { emergencyReceiver: Boolean(form.value.emergencyReceiver) }
        : {}),
    })
    back()
    return
  }
  updateItem(props.section, row.value.id, form.value)
  back()
}
function apply() {
  if (!row.value || !action.value) return
  formError.value = ''
  try {
    if (props.section === 'bookings') {
      applyBooking(row.value, action.value, {
        reason: reason.value,
        slotId: selectedSlot.value,
        followUp: followUp.value,
        followUpDate: followUpDate.value,
      })
    } else if (props.section === 'emergency') {
      const item = row.value
      if (action.value === 'IN_PROGRESS' && item.status === 'WAITING_ACK') {
        item.handlerTeacherId = session.user.teacherId
        item.acceptedAt = new Date().toISOString()
        item.status = 'IN_PROGRESS'
      } else if (
        action.value === 'TRANSFERRED' &&
        ownEmergency.value &&
        reason.value.trim() &&
        transferTeacher.value
      ) {
        item.transfer = {
          id: `transfer_${Date.now()}`,
          fromTeacherId: session.user.teacherId,
          toTeacherId: transferTeacher.value,
          reason: reason.value,
          status: 'PENDING',
        }
      } else if (action.value === 'CLOSED' && ownEmergency.value && reason.value.trim()) {
        item.status = 'CLOSED'
        item.closedAt = new Date().toISOString()
        if (item.transfer?.status === 'PENDING') item.transfer.status = 'CANCELLED'
      } else throw new Error('请选择接收教师或填写处置说明。')
      item.history.push({
        action: action.value,
        actor: session.user.name,
        note: reason.value,
        createdAt: new Date().toISOString(),
      })
      item.version += 1
      persist()
    } else if (props.section === 'followups') {
      if (!reason.value.trim()) throw new Error('请填写随访结果或取消原因。')
      updateItem('followups', row.value.id, {
        status: action.value,
        result: reason.value,
        completedAt: new Date().toISOString(),
      })
    } else {
      const changes = { status: action.value }
      if (reason.value) changes.result = reason.value
      if (props.section === 'feedback') changes.handler = session.user?.name || '管理员'
      updateItem(props.section, row.value.id, changes)
    }
  } catch (error) {
    formError.value = error.message
    return
  }
  form.value = { ...row.value }
  action.value = ''
  reason.value = ''
}
function endCase(caseId) {
  try {
    closeFollowUp(caseId, reason.value)
    formError.value = ''
  } catch (error) {
    formError.value = error.message
  }
}
function addFollowUp(caseId) {
  try {
    scheduleFollowUp(caseId, followUpDate.value, followUpPurpose.value)
    formError.value = ''
    followUpPurpose.value = ''
  } catch (error) {
    formError.value = error.message
  }
}
function respondTransfer(accept) {
  const item = row.value
  if (item?.transfer?.status !== 'PENDING' || item.transfer.toTeacherId !== session.user?.teacherId)
    return
  item.transfer.status = accept ? 'ACCEPTED' : 'REJECTED'
  if (accept) {
    item.handlerTeacherId = session.user.teacherId
    item.status = 'TRANSFERRED'
  }
  item.history.push({
    action: accept ? 'TRANSFERRED' : '拒绝移交',
    actor: session.user.name,
    createdAt: new Date().toISOString(),
    note: '',
  })
  item.version += 1
  persist()
}
const actions = computed(
  () =>
    ({
      bookings: bookingActions(row.value),
      emergency:
        row.value?.status === 'WAITING_ACK'
          ? ['IN_PROGRESS']
          : ownEmergency.value && ['IN_PROGRESS', 'TRANSFERRED'].includes(row.value?.status)
            ? [...(row.value.transfer?.status === 'PENDING' ? [] : ['TRANSFERRED']), 'CLOSED']
            : [],
      followups: row.value?.status === 'PENDING' ? ['COMPLETED', 'CANCELLED'] : [],
      feedback: ['处理中', '已处理'],
      accounts: ['正常', '已停用'],
      teachers: ['正常', '已停用'],
    })[props.section] || [],
)
</script>
<template>
  <div v-if="!embedded" class="page-head">
    <div>
      <div class="eyebrow">业务管理</div>
      <h1>{{ meta.title }}</h1>
      <p>{{ meta.desc }}</p>
    </div>
    <button
      v-if="['accounts', 'teachers'].includes(section) && !id"
      class="primary"
      @click="open('new')"
    >
      ＋ 新增{{ section === 'accounts' ? '学生' : '教师' }}
    </button>
  </div>
  <div v-if="section === 'accounts'" class="info-strip">
    此处维护账号和基础资料。咨询记录由教师在咨询管理中查看。
  </div>
  <div v-if="!id" class="list-panel">
    <div class="list-toolbar">
      <div class="search-box"><span>⌕</span><input v-model="query" placeholder="搜索记录" /></div>
      <select v-model="status">
        <option>全部状态</option>
        <option v-for="x in statuses" :key="x" :value="x">
          {{ statusLabel(x, section) }}
        </option></select
      ><span class="result-count">共 {{ rows.length }} 条</span>
    </div>
    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th v-for="field in meta.fields" :key="field[0]">{{ field[1] }}</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in rows" :key="item.id">
            <td v-for="field in meta.fields" :key="field[0]">
              <span
                v-if="field[0] === 'status'"
                :class="[
                  'badge',
                  ['已停用', '待处理', 'WAITING_ACK', 'PENDING', 'RESCHEDULE_PROPOSED'].includes(
                    item.status,
                  )
                    ? 'orange'
                    : ['处理中', 'IN_PROGRESS', 'CONFIRMED', 'TRANSFERRED'].includes(item.status)
                      ? 'blue'
                      : 'green',
                ]"
                >{{ display(item, field[0]) }}</span><span v-else>{{
                display(item, field[0])
              }}</span>
            </td>
            <td><button class="text-button" @click="open(item.id)">查看详情 →</button></td>
          </tr>
          <tr v-if="!rows.length">
            <td :colspan="meta.fields.length + 1" class="empty">没有符合条件的记录</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
  <div v-else class="detail-page">
    <button class="back-link" @click="back">← 返回列表</button
    ><template v-if="id === 'new'"
      ><section class="panel">
        <h3>基础资料</h3>
        <div class="form-grid">
          <label
            v-for="field in meta.fields.filter(
              (x) => !['status', 'lastLogin', 'bookings'].includes(x[0]),
            )"
            :key="field[0]"
            >{{ field[1] }}<input v-model="form[field[0]]" :placeholder="`请输入${field[1]}`"
          /></label>
        </div>
        <label v-if="section === 'teachers'"
          >紧急求助接收组<select v-model="form.emergencyReceiver">
            <option :value="true">加入接收组</option>
            <option :value="false">未加入</option>
          </select></label
        >
        <button class="primary" @click="save">创建账号</button>
        <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
      </section></template
    ><template v-else-if="row"
      ><div class="detail-grid">
        <section class="panel">
          <h3>
            {{
              section === 'emergency'
                ? ownEmergency
                  ? row.student
                  : '待处理求助'
                : row.name || row.student || row.title || row.content || row.type
            }}
          </h3>
          <p class="muted">
            记录编号 {{ row.id }} · 当前状态 {{ statusLabel(row.status, section) }}
          </p>
          <div class="detail-tabs" v-if="section === 'students'">
            <button
              v-for="t in ['概览', '预约与咨询', '随访']"
              :key="t"
              :class="{ selected: tab === t }"
              @click="tab = t"
            >
              {{ t }}
            </button>
          </div>
          <template v-if="section === 'students' && tab !== '概览'">
            <div v-if="tab === '预约与咨询'" class="related-records">
              <RouterLink
                v-for="item in studentBookings"
                :key="item.id"
                :to="`/app/bookings/${item.id}`"
                class="related-record"
              >
                <strong>{{ timeRange(item) }}</strong><span
                  >{{ item.location }} · {{ statusLabel(item.status, 'bookings') }}</span
                ><small>查看预约 →</small>
              </RouterLink>
              <p v-if="!studentBookings.length" class="detail-copy">暂无预约与咨询记录</p>
            </div>
            <div v-else-if="tab === '随访'" class="related-records">
              <RouterLink
                v-for="item in studentFollowups"
                :key="item.id"
                :to="`/app/followups/${item.id}`"
                class="related-record"
              >
                <strong>{{ display(item, 'date') }}</strong><span
                  >{{ item.result }} · {{ statusLabel(item.status, 'followups') }}</span
                ><small>查看随访 →</small>
              </RouterLink>
              <p v-if="!studentFollowups.length" class="detail-copy">暂无随访记录</p>
            </div>
          </template>
          <dl v-else class="detail-dl">
            <template v-for="field in meta.fields" :key="field[0]"
              ><dt>{{ field[1] }}</dt>
              <dd>{{ display(row, field[0]) }}</dd></template
            >
          </dl>
          <RouterLink
            v-if="section === 'students'"
            class="secondary"
            :to="`/app/emotions/${row.id}`"
            >查看学生情绪 →</RouterLink
          ><template v-if="section === 'bookings'"
            ><div class="detail-block">
              <h3>咨询准备单</h3>
              <p>{{ row.preparation?.topic }}</p>
              <small>期望获得的帮助：{{ row.preparation?.expectation || '未填写' }}</small>
            </div>
            <div class="detail-block">
              <h3>学生授权材料</h3>
              <details
                v-for="artifact in row.sharedArtifacts"
                :key="artifact.id"
                class="summary-card"
              >
                <summary>{{ artifact.title }}</summary>
                <small>授权时间 {{ new Date(artifact.createdAt).toLocaleString('zh-CN') }}</small>
                <p v-if="artifact.consentStatus === 'ACTIVE'">{{ artifact.text }}</p>
                <p v-else>授权已撤回</p>
              </details>
              <p v-if="!row.sharedArtifacts?.length">未附加对话小结</p>
            </div>
            <div class="detail-block">
              <h3>状态时间线</h3>
              <p v-for="(event, index) in row.history" :key="index">
                {{ new Date(event.createdAt).toLocaleString('zh-CN') }} ·
                {{ event.action || statusLabel(event.toStatus, 'bookings') }} {{ event.reason }}
              </p>
              <p v-if="row.proposal?.status === 'PENDING'">
                建议改约：{{ timeRange(row.proposal) }} · {{ row.proposal.location }}
              </p>
            </div>
            <div v-if="note" class="detail-block">
              <h3>咨询记录</h3>
              <p>{{ note.content }}</p>
              <p v-if="row.rating">
                学生评价：{{ row.rating.stars }} 星 · {{ row.rating.comment }}
              </p>
            </div></template
          ><template v-if="section === 'emergency'">
            <div class="detail-block emergency-detail-block">
              <h3>求助信息</h3>
              <p v-if="ownEmergency">{{ row.message }}</p>
              <p v-else>学生主动提交的求助，接收后可查看详细内容和联系方式。</p>
              <p v-if="ownEmergency">联系方式：{{ row.contactPhone || '未填写' }}</p>
              <div class="emergency-meta">
                <span
                  >等待时长 <strong>{{ display(row, 'waiting') }}</strong></span
                ><span
                  >处理状态 <strong>{{ statusLabel(row.status, section) }}</strong></span
                >
              </div>
            </div>
            <div class="detail-block">
              <h3>处理进度</h3>
              <p>{{ display(row, 'createdAt') }} · 学生提交求助</p>
              <p v-if="ownEmergency && row.transfer?.status === 'PENDING'">移交等待目标教师确认</p>
              <template v-if="ownEmergency"
                ><p v-for="(event, index) in row.history" :key="index">
                  {{ statusLabel(event.action, section) }} · {{ event.note }}
                </p></template
              >
              <div
                v-if="
                  row.transfer?.status === 'PENDING' &&
                  row.transfer.toTeacherId === session.user?.teacherId
                "
              >
                <button class="primary" @click="respondTransfer(true)">接受移交</button
                ><button class="secondary" @click="respondTransfer(false)">拒绝移交</button>
              </div>
            </div> </template
          ><template v-if="section === 'followups'">
            <div class="detail-block">
              <h3>随访记录</h3>
              <p>{{ row.result }}</p>
              <small>计划日期：{{ display(row, 'date') }} · 负责老师：{{ row.teacher }}</small>
            </div> </template
          ><template v-if="section === 'feedback'"
            ><div class="detail-block">
              <h3>反馈内容</h3>
              <p>{{ row.content }}</p>
              <small>联系方式：{{ row.contact }}</small>
            </div></template
          >
        </section>
        <aside class="panel">
          <h3>处理事项</h3>
          <p class="muted">填写处理说明，并更新当前记录。</p>
          <div v-if="actions.length" class="action-form">
            <label
              >处理方式<select v-model="action">
                <option value="">请选择</option>
                <option v-for="x in actions" :key="x" :value="x">
                  {{
                    section === 'emergency' && x === 'IN_PROGRESS'
                      ? '接收求助'
                      : section === 'emergency' && x === 'TRANSFERRED'
                        ? '发起移交'
                        : statusLabel(x, section)
                  }}
                </option>
              </select></label
            ><label
              >处理说明<textarea
                v-model="reason"
                placeholder="填写处理依据或后续安排"
              ></textarea></label
            ><label v-if="section === 'bookings' && action === 'RESCHEDULE_PROPOSED'"
              >建议时段<select v-model="selectedSlot">
                <option value="">选择开放时段</option>
                <option v-for="slot in candidateSlots" :key="slot.id" :value="slot.id">
                  {{ timeRange(slot) }} · {{ slot.location }}
                </option>
              </select></label
            >
            <template v-if="section === 'bookings' && action === 'COMPLETED'"
              ><label
                >后续安排<select v-model="followUp">
                  <option :value="false">无需继续跟进</option>
                  <option :value="true">建立后续跟进</option>
                </select></label
              ><label v-if="followUp">随访日期<input v-model="followUpDate" type="date" /></label
            ></template>
            <label v-if="section === 'emergency' && action === 'TRANSFERRED'"
              >接收教师<select v-model="transferTeacher">
                <option value="">请选择</option>
                <option
                  v-for="teacher in data.teachers.filter(
                    (item) =>
                      item.id !== session.user?.teacherId &&
                      item.status === '正常' &&
                      item.emergencyReceiver,
                  )"
                  :key="teacher.id"
                  :value="teacher.id"
                >
                  {{ teacher.name }}
                </option>
              </select></label
            >
            <button class="primary" :disabled="!action" @click="apply">确认处理</button>
          </div>
          <div v-if="section === 'students' && studentCases.length" class="detail-block">
            <h3>跟进档案</h3>
            <div v-for="item in studentCases" :key="item.id" class="summary-card">
              <p>{{ item.status === 'OPEN' ? '跟进中' : '已结束' }}</p>
              <template v-if="item.status === 'OPEN'"
                ><div class="form-grid single">
                  <label>后续随访日期<input v-model="followUpDate" type="date" /></label
                  ><label
                    >随访计划<textarea
                      v-model="followUpPurpose"
                      placeholder="填写下次联系计划"
                    /></label
                  ><button class="primary" @click="addFollowUp(item.id)">新增随访</button
                  ><label>结束跟进原因<textarea v-model="reason" /></label
                  ><button class="secondary" @click="endCase(item.id)">结束跟进</button>
                </div></template
              >
              <p v-else>{{ item.closeReason }}</p>
            </div>
          </div>
          <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
          <div v-if="['accounts', 'teachers'].includes(section)" class="detail-block">
            <h3>编辑资料</h3>
            <div class="form-grid single">
              <label
                v-for="field in meta.fields.filter(
                  (x) => !['status', 'lastLogin', 'bookings'].includes(x[0]),
                )"
                :key="field[0]"
                >{{ field[1] }}<input v-model="form[field[0]]"
              /></label>
            </div>
            <label v-if="section === 'teachers'"
              >紧急求助接收组<select v-model="form.emergencyReceiver">
                <option :value="true">加入接收组</option>
                <option :value="false">未加入</option>
              </select></label
            >
            <button class="secondary" @click="save">保存资料</button>
            <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
          </div>
        </aside>
      </div></template
    >
    <div v-else class="state-panel">
      <h2>无法查看这条记录</h2>
      <p>记录不存在，或当前账号没有访问权限。</p>
      <button class="secondary" @click="back">返回列表</button>
    </div>
  </div>
</template>
