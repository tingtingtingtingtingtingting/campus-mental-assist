<script setup>
import PasswordField from '../../components/PasswordField.vue'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import './PeopleManagementPage.css'

const props = defineProps({ section: { type: String, required: true }, id: String })
const router = useRouter()
const isStudent = computed(() => props.section === 'accounts')
const endpoint = computed(() => '/admin/' + (isStudent.value ? 'students' : 'teachers'))
const entityName = computed(() => (isStudent.value ? '学生' : '教师'))
const records = ref([])
const counts = ref({ total: 0, active: 0, disabled: 0 })
const query = ref('')
const status = ref('')
const page = ref(1)
const total = ref(0)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const form = ref({})
const reason = ref('')
const resetPassword = ref('')
const assignment = ref(null)
const teachers = ref([])
const chosenTeacher = ref('')
const assignmentReason = ref('')
const importFile = ref(null)
const importResult = ref(null)
const importKey = ref('')
const pageSize = 20
let loadSequence = 0

function emptyForm() {
  return {
    account: '',
    initialPassword: '',
    name: '',
    studentNumber: '',
    college: '',
    grade: '',
    className: '',
    employeeNumber: '',
    title: '',
    experienceYears: null,
    contactPhone: '',
    specialtyText: '',
    introduction: '',
    acceptingBookings: true,
    emergencyReceiver: false,
  }
}

function labelStatus(value) {
  return value === 'ACTIVE' ? '正常使用' : '已停用'
}

function timeText(value) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '尚未登录'
}

function listPath(filters = {}) {
  const params = new URLSearchParams(filters)
  return endpoint.value + '?' + params.toString()
}

async function loadList(sequence = ++loadSequence) {
  busy.value = true
  error.value = ''
  try {
    const filters = { page: String(page.value), pageSize: String(pageSize) }
    if (query.value.trim()) filters.keyword = query.value.trim()
    if (status.value) filters.status = status.value
    const [result, active, disabled] = await Promise.all([
      apiRequest(listPath(filters)),
      apiRequest(listPath({ page: '1', pageSize: '1', status: 'ACTIVE' })),
      apiRequest(listPath({ page: '1', pageSize: '1', status: 'DISABLED' })),
    ])
    if (sequence !== loadSequence) return
    records.value = result.items
    total.value = result.total
    counts.value = {
      total: active.total + disabled.total,
      active: active.total,
      disabled: disabled.total,
    }
  } catch (exception) {
    if (sequence === loadSequence) error.value = exception.message
  } finally {
    if (sequence === loadSequence) busy.value = false
  }
}

async function loadAssignment(id) {
  const [assigned, available] = await Promise.all([
    apiRequest(
      '/admin/student-assignments?studentId=' +
        encodeURIComponent(id) +
        '&active=true&page=1&pageSize=1',
    ),
    apiRequest('/admin/teachers?status=ACTIVE&page=1&pageSize=100'),
  ])
  if (props.id !== id) return
  assignment.value = assigned.items[0] || null
  teachers.value = available.items
  chosenTeacher.value = assignment.value?.teacherId || ''
}

async function loadDetail(sequence) {
  busy.value = true
  try {
    if (props.id === 'new') {
      form.value = emptyForm()
    } else {
      const data = await apiRequest(endpoint.value + '/' + encodeURIComponent(props.id))
      if (sequence !== loadSequence) return
      form.value = { ...emptyForm(), ...data, specialtyText: (data.specialties || []).join('、') }
      if (isStudent.value) await loadAssignment(props.id)
    }
  } catch (exception) {
    if (sequence === loadSequence) error.value = exception.message
  } finally {
    if (sequence === loadSequence) busy.value = false
  }
}

watch(
  () => [props.section, props.id],
  () => {
    const sequence = ++loadSequence
    error.value = notice.value = reason.value = resetPassword.value = assignmentReason.value = ''
    assignment.value = null
    teachers.value = []
    form.value = {}
    if (props.id) loadDetail(sequence)
    else {
      page.value = 1
      loadList(sequence)
    }
  },
  { immediate: true },
)

function search() {
  page.value = 1
  loadList()
}

function changePage(nextPage) {
  page.value = nextPage
  loadList()
}

function open(id) {
  router.push('/app/' + props.section + '/' + id)
}

function back() {
  router.push('/app/' + props.section)
}

async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = notice.value = ''
  try {
    await action()
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}

function save() {
  run(async () => {
    const item = form.value
    const body = isStudent.value
      ? {
          name: item.name,
          studentNumber: item.studentNumber,
          college: item.college,
          grade: item.grade,
          className: item.className || null,
        }
      : {
          name: item.name,
          employeeNumber: item.employeeNumber,
          title: item.title || null,
          experienceYears: item.experienceYears === '' ? null : item.experienceYears,
          contactPhone: item.contactPhone || null,
          specialties: item.specialtyText
            .split(/[、,，]/)
            .map((value) => value.trim())
            .filter(Boolean),
          introduction: item.introduction || null,
          acceptingBookings: item.acceptingBookings,
          emergencyReceiver: item.emergencyReceiver,
        }
    if (props.id === 'new') {
      body.account = item.account
      body.initialPassword = item.initialPassword
      await apiRequest(endpoint.value, { method: 'POST', body })
      back()
    } else {
      const value = await apiRequest(endpoint.value + '/' + props.id, {
        method: 'PATCH',
        body: { ...body, version: item.version },
      })
      form.value = { ...emptyForm(), ...value, specialtyText: (value.specialties || []).join('、') }
      notice.value = '资料已保存'
    }
  })
}

function changeStatus() {
  run(async () => {
    if (!reason.value.trim()) throw new Error('请填写启停原因')
    const value = await apiRequest(endpoint.value + '/' + props.id + '/status', {
      method: 'POST',
      body: {
        version: form.value.version,
        reason: reason.value,
        status: form.value.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
      },
    })
    form.value = { ...form.value, ...value }
    reason.value = ''
    notice.value = '账号状态已更新'
  })
}

function reset() {
  run(async () => {
    if (!reason.value.trim() || !resetPassword.value) throw new Error('请填写重置密码及原因')
    await apiRequest(endpoint.value + '/' + props.id + '/reset-password', {
      method: 'POST',
      body: { version: form.value.version, reason: reason.value, newPassword: resetPassword.value },
    })
    form.value = { ...form.value, ...(await apiRequest(endpoint.value + '/' + props.id)) }
    resetPassword.value = reason.value = ''
    notice.value = '密码已重置，旧登录状态已撤销'
  })
}

function assign() {
  run(async () => {
    if (!chosenTeacher.value || !assignmentReason.value.trim())
      throw new Error('请选择教师并填写原因')
    await apiRequest('/admin/student-assignments', {
      method: 'POST',
      body: {
        studentId: props.id,
        teacherId: chosenTeacher.value,
        reason: assignmentReason.value,
      },
    })
    await loadAssignment(props.id)
    assignmentReason.value = ''
    notice.value = '负责关系已更新'
  })
}

function endAssignment() {
  run(async () => {
    if (!assignmentReason.value.trim()) throw new Error('请填写结束原因')
    await apiRequest('/admin/student-assignments/' + assignment.value.id + '/end', {
      method: 'POST',
      body: { version: assignment.value.version, reason: assignmentReason.value },
    })
    await loadAssignment(props.id)
    assignmentReason.value = ''
    notice.value = '负责关系已结束'
  })
}

function chooseImport(event) {
  importFile.value = event.target.files?.[0] || null
  importResult.value = null
  importKey.value = globalThis.crypto.randomUUID()
}

function importStudents(mode) {
  run(async () => {
    if (!importFile.value) throw new Error('请选择 CSV 或 XLSX 文件')
    const body = new FormData()
    body.append('file', importFile.value)
    body.append('mode', mode)
    importResult.value = await apiRequest('/admin/students/import', {
      method: 'POST',
      body,
      headers: { 'Idempotency-Key': importKey.value },
    })
    if (importResult.value.committed) {
      notice.value = '成功导入 ' + importResult.value.successCount + ' 位学生'
      await loadList()
    }
  })
}
</script>

<template>
  <div v-if="error" class="people-message error" role="alert">{{ error }}</div>
  <div v-if="notice" class="people-message success" role="status">{{ notice }}</div>
  <template v-if="!id">
    <div class="admin-stats three people-stats">
      <article
        v-for="item in [
          { label: '账号总数', value: counts.total, tone: 'blue' },
          { label: '正常使用', value: counts.active, tone: 'teal' },
          { label: '已停用', value: counts.disabled, tone: 'orange' },
        ]"
        :key="item.label"
        class="admin-stat"
        :class="item.tone"
      >
        <span>{{ item.label }}</span><strong>{{ item.value }}</strong>
      </article>
    </div>
    <section class="list-panel">
      <form class="list-toolbar" @submit.prevent="search">
        <div class="search-box">
          <span>⌕</span><input v-model="query" placeholder="搜索姓名、账号及编号" />
        </div>
        <select v-model="status" @change="search">
          <option value="">全部状态</option>
          <option value="ACTIVE">正常使用</option>
          <option value="DISABLED">已停用</option>
        </select>
        <button class="secondary" type="submit">查询</button>
        <span class="result-count">共 {{ total }} 条</span>
      </form>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>姓名</th>
              <th>登录账号</th>
              <th>{{ isStudent ? '学号' : '工号' }}</th>
              <th>{{ isStudent ? '学院 / 年级' : '擅长领域' }}</th>
              <th>状态</th>
              <th>最近登录</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records" :key="item.id">
              <td>
                <strong>{{ item.name }}</strong>
              </td>
              <td>{{ item.account }}</td>
              <td>{{ isStudent ? item.studentNumber : item.employeeNumber }}</td>
              <td>
                {{
                  isStudent
                    ? [item.college, item.grade].join(' / ')
                    : (item.specialties || []).join('、')
                }}
              </td>
              <td>
                <span
                  class="people-status"
                  :class="item.status === 'ACTIVE' ? 'active' : 'disabled'"
                  >{{ labelStatus(item.status) }}</span
                >
              </td>
              <td>{{ timeText(item.lastLoginAt) }}</td>
              <td><button class="text-button" @click="open(item.id)">查看详情 →</button></td>
            </tr>
            <tr v-if="!records.length">
              <td colspan="7" class="empty">{{ busy ? '加载中…' : '暂无符合条件的账号' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="people-pagination">
        <button
          class="secondary"
          :disabled="page <= 1 || busy"
          @click="changePage(page - 1)"
        >
          上一页
        </button>
        <span>第 {{ page }} / {{ Math.max(1, Math.ceil(total / pageSize)) }} 页</span>
        <button
          class="secondary"
          :disabled="page * pageSize >= total || busy"
          @click="changePage(page + 1)"
        >
          下一页
        </button>
      </div>
    </section>
    <section v-if="isStudent" class="panel people-card">
      <h3>批量导入学生</h3>
      <p>
        上传 CSV 或 XLSX，表头为 account、initialPassword、name、studentNumber、college、grade，可选
        className。
      </p>
      <div class="people-actions">
        <input type="file" accept=".csv,.xlsx" @change="chooseImport" />
        <button
          class="secondary"
          :disabled="busy || !importFile"
          @click="importStudents('VALIDATE')"
        >
          校验文件
        </button>
        <button
          class="primary"
          :disabled="
            busy || !importResult || importResult.failureCount > 0 || importResult.committed
          "
          @click="importStudents('COMMIT')"
        >
          确认导入
        </button>
      </div>
      <div v-if="importResult" class="people-import-result">
        <p>
          共 {{ importResult.total }} 行，有效 {{ importResult.validCount }} 行，错误
          {{ importResult.failureCount }} 行。
        </p>
        <ul v-if="importResult.errors.length">
          <li v-for="(item, index) in importResult.errors" :key="index">
            第 {{ item.row }} 行 · {{ item.field }} · {{ item.message }}
          </li>
        </ul>
      </div>
    </section>
  </template>
  <template v-else>
    <button class="back-link" @click="back">← 返回列表</button>
    <section class="panel people-card">
      <div class="people-heading">
        <h2>{{ id === 'new' ? '新增' + entityName : form.name + ' · 账号详情' }}</h2>
        <span
          v-if="id !== 'new' && form.status"
          class="people-status"
          :class="form.status === 'ACTIVE' ? 'active' : 'disabled'"
          >{{ labelStatus(form.status) }}</span
        >
      </div>
      <form v-if="form.account !== undefined" class="form-grid people-form" @submit.prevent="save">
        <label>登录账号<input v-model="form.account" :readonly="id !== 'new'" required /></label>
        <label v-if="id === 'new'"
          >初始密码<PasswordField v-model="form.initialPassword" minlength="8" required
         /></label>
        <label>姓名<input v-model="form.name" required /></label>
        <template v-if="isStudent">
          <label>学号<input v-model="form.studentNumber" required /></label>
          <label>学院<input v-model="form.college" required /></label>
          <label>年级<input v-model="form.grade" required /></label>
          <label>班级<input v-model="form.className" /></label>
        </template>
        <template v-else>
          <label>工号<input v-model="form.employeeNumber" required /></label>
          <label>职称<input v-model="form.title" /></label>
          <label
            >从业年数<input v-model.number="form.experienceYears" type="number" min="0" max="80"
          /></label>
          <label>联系电话<input v-model="form.contactPhone" /></label>
          <label>擅长领域<input v-model="form.specialtyText" placeholder="用顿号分隔" /></label>
          <label>个人简介<textarea v-model="form.introduction" rows="3" /></label>
          <label class="people-checkbox"
            ><input v-model="form.acceptingBookings" type="checkbox" /> 开放咨询预约</label
          >
          <label class="people-checkbox"
            ><input v-model="form.emergencyReceiver" type="checkbox" /> 紧急求助接收组</label
          >
        </template>
        <div class="people-actions">
          <button class="primary" type="submit" :disabled="busy">保存资料</button>
        </div>
      </form>
    </section>
    <section v-if="id !== 'new' && form.account" class="panel people-card">
      <h3>账号安全</h3>
      <div class="form-grid people-form">
        <label>操作原因<input v-model="reason" placeholder="填写启停或重置原因" /></label>
        <label>重置密码<PasswordField v-model="resetPassword" minlength="8"  /></label>
      </div>
      <div class="people-actions">
        <button class="secondary" :disabled="busy" @click="changeStatus">
          {{ form.status === 'ACTIVE' ? '停用账号' : '启用账号' }}</button
        ><button class="danger-button" :disabled="busy" @click="reset">重置密码</button>
      </div>
    </section>
    <section v-if="isStudent && id !== 'new'" class="panel people-card">
      <h3>负责教师</h3>
      <p>
        当前负责教师：{{
          teachers.find((item) => item.id === assignment?.teacherId)?.name ||
          (assignment ? '已分配' : '未分配')
        }}
      </p>
      <div class="form-grid people-form">
        <label
          >选择教师<select v-model="chosenTeacher">
            <option value="">请选择</option>
            <option v-for="item in teachers" :key="item.id" :value="item.id">
              {{ item.name }} · {{ item.employeeNumber }}
            </option>
          </select></label
        >
        <label>调整原因<input v-model="assignmentReason" /></label>
      </div>
      <div class="people-actions">
        <button class="primary" :disabled="busy" @click="assign">保存负责关系</button
        ><button v-if="assignment" class="secondary" :disabled="busy" @click="endAssignment">
          结束负责关系
        </button>
      </div>
    </section>
  </template>
</template>
