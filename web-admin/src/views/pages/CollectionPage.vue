<script setup>
import './CollectionPage.css'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { data, updateItem, addItem } from '../../data/store'
import { canAccessStudent } from '../../data/auth'
const props = defineProps({ section: String, id: String })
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
      ['mode', '咨询方式'],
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
      ['student', '学生'],
      ['created', '发起时间'],
      ['waiting', '等待时长'],
      ['handler', '接单人'],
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
  tree: {
    title: '树洞管理',
    desc: '审核公开内容、回复与举报。',
    fields: [
      ['content', '内容摘要'],
      ['tag', '标签'],
      ['created', '发布时间'],
      ['replies', '回复数'],
      ['reports', '举报数'],
      ['status', '状态'],
    ],
  },
  reports: {
    title: '内容举报',
    desc: '处理针对帖子和回复的举报。',
    fields: [
      ['content', '被举报内容'],
      ['category', '类别'],
      ['created', '提交时间'],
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
  reason = ref(''),
  action = ref(''),
  tab = ref('概览')
const row = computed(() =>
  data[props.section]?.find(
    (x) => x.id === props.id && (props.section !== 'students' || canAccessStudent()),
  ),
)
const rows = computed(() =>
  (data[props.section] || []).filter(
    (x) =>
      (props.section !== 'students' || canAccessStudent()) &&
      (!query.value || Object.values(x).join(' ').includes(query.value)) &&
      (status.value === '全部状态' || x.status === status.value),
  ),
)
const statuses = computed(() => [...new Set((data[props.section] || []).map((x) => x.status))])
watch(
  row,
  (x) => {
    form.value = x ? structuredClone(x) : {}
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
  if (!row.value) {
    const id = `${props.section}_${Date.now()}`
    addItem(props.section, { ...form.value, id, status: '正常' })
    back()
    return
  }
  updateItem(props.section, row.value.id, form.value)
  back()
}
function apply() {
  if (!row.value || !action.value) return
  const changes = { status: action.value }
  if (reason.value) changes.result = reason.value
  if (props.section === 'emergency' && action.value === '处理中') changes.handler = '张老师'
  updateItem(props.section, row.value.id, changes)
  form.value = { ...row.value }
  action.value = ''
  reason.value = ''
}
const actions = computed(
  () =>
    ({
      bookings: ['已确认', '待学生确认改约', '已拒绝', '已完成'],
      emergency: ['处理中', '已移交', '已结束'],
      tree: ['公开', '已隐藏'],
      reports: ['处理中', '已处理', '已驳回'],
      followups: ['已完成', '已取消'],
      feedback: ['处理中', '已处理'],
      accounts: ['正常', '已停用'],
      teachers: ['正常', '已停用'],
    })[props.section] || [],
)
</script>
<template>
  <div class="page-head">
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
  <div v-if="['tree', 'reports'].includes(section)" class="split-tabs">
    <RouterLink to="/app/tree" :class="{ selected: section === 'tree' }">帖子与回复</RouterLink
    ><RouterLink to="/app/reports" :class="{ selected: section === 'reports' }"
      >内容举报</RouterLink
    >
  </div>
  <div v-if="section === 'accounts'" class="info-strip">
    账号和基础资料与心理业务档案分开管理；资料归属始终以稳定 studentId 关联。
  </div>
  <div v-if="!id" class="list-panel">
    <div class="list-toolbar">
      <div class="search-box"><span>⌕</span><input v-model="query" placeholder="搜索记录" /></div>
      <select v-model="status">
        <option>全部状态</option>
        <option v-for="x in statuses" :key="x">{{ x }}</option></select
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
              <span v-if="field[0] === 'status'" class="badge green">{{ item.status }}</span><span
                v-else
                >{{ item[field[0]] ?? '—' }}</span
              >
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
        <button class="primary" @click="save">创建账号</button>
      </section></template
    ><template v-else-if="row"
      ><div class="detail-grid">
        <section class="panel">
          <h3>{{ row.name || row.student || row.title || row.content || row.type }}</h3>
          <p class="muted">记录编号 {{ row.id }} · 当前状态 {{ row.status }}</p>
          <div class="detail-tabs" v-if="section === 'students'">
            <button
              v-for="t in ['概览', '预约与咨询', '测评摘要', '随访']"
              :key="t"
              :class="{ selected: tab === t }"
              @click="tab = t"
            >
              {{ t }}
            </button>
          </div>
          <template v-if="section === 'students' && tab !== '概览'"
            ><p class="detail-copy">{{ tab }}记录按 studentId 展示。</p>
            <RouterLink
              v-if="tab === '测评摘要'"
              class="text-button"
              :to="`/app/emotions/${row.id}`"
              >查看情绪变化 →</RouterLink
            ></template
          >
          <dl v-else class="detail-dl">
            <template v-for="field in meta.fields" :key="field[0]"
              ><dt>{{ field[1] }}</dt>
              <dd>{{ row[field[0]] ?? '—' }}</dd></template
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
              <p>{{ row.topic }}</p>
              <small>期望获得的帮助：{{ row.hope }}</small>
            </div>
            <div class="detail-block">
              <h3>学生授权材料</h3>
              <p v-for="x in row.artifacts" :key="x">{{ x }}</p>
              <p v-if="!row.artifacts?.length">未附加共享材料</p>
            </div>
            <div class="detail-block">
              <h3>状态时间线</h3>
              <p>{{ row.created }} · 学生提交预约</p>
            </div></template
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
                <option v-for="x in actions" :key="x">{{ x }}</option>
              </select></label
            ><label
              >处理说明<textarea
                v-model="reason"
                placeholder="填写处理依据或后续安排"
              ></textarea></label
            ><button class="primary" :disabled="!action" @click="apply">确认处理</button>
          </div>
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
            <button class="secondary" @click="save">保存资料</button>
          </div>
        </aside>
      </div></template
    >
  </div>
</template>
