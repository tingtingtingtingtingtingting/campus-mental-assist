<script setup>
import { computed, onServerPrefetch, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import { allPages } from '../../data/assessmentApi'
import { emotionSources } from '../../data/assessmentContract'
import { sourceColors } from '../../data/emotionAnalytics'
import BaseIcon from '../../components/BaseIcon.vue'
import StudentEmotionDetail from './StudentEmotionDetail.vue'
import './EmotionPage.css'

const route = useRoute()
const router = useRouter()
const keyword = ref('')
const college = ref('全部学院')
const teacher = ref('全部老师')
const accessibleStudents = ref([])
const student = ref(null)
const overview = ref({
  studentCount: 0,
  withRecentRecords: 0,
  withAssessments: 0,
  colleges: [],
  assignedTeachers: [],
})
const loading = ref(false)
const error = ref('')
let sequence = 0

function view(profile) {
  return {
    ...profile,
    id: profile.studentId,
    number: profile.studentNumber,
    teacher: profile.assignedTeacher?.name || '未分配',
    last: profile.lastRecordedAt
      ? new Date(profile.lastRecordedAt).toLocaleString('zh-CN')
      : '暂无记录',
    days: profile.observedDays,
    sources: Object.keys(profile.sourceCounts || {}).map((key) => emotionSources[key]),
    change: profile.recordCount ? '近7天共有 ' + profile.recordCount + ' 条记录' : '近7天暂无记录',
  }
}

async function load(id) {
  const current = ++sequence
  loading.value = true
  error.value = ''
  student.value = null
  try {
    if (id) {
      const result = await apiRequest('/staff/students/' + id + '/emotion-profile')
      if (current === sequence) student.value = view(result)
    } else {
      const [summary, rows] = await Promise.all([
        apiRequest('/staff/student-emotion-overview'),
        allPages('/staff/student-emotions'),
      ])
      if (current === sequence) {
        overview.value = summary
        accessibleStudents.value = rows.map(view)
      }
    }
  } catch (exception) {
    if (current === sequence) error.value = exception.message
  } finally {
    if (current === sequence) loading.value = false
  }
}

let pending
watch(
  () => route.params.id,
  (id) => {
    pending = load(id)
  },
  { immediate: true },
)
onServerPrefetch(() => pending)
const colleges = computed(() => overview.value.colleges)
const teachers = computed(() => [...new Set(accessibleStudents.value.map((item) => item.teacher))])
const list = computed(() =>
  accessibleStudents.value.filter(
    (item) =>
      (!keyword.value || `${item.name}${item.number}`.includes(keyword.value.trim())) &&
      (college.value === '全部学院' || item.college === college.value) &&
      (teacher.value === '全部老师' || item.teacher === teacher.value),
  ),
)
const sourceMap = Object.fromEntries(
  Object.entries(emotionSources).map(([key, label]) => [label, sourceColors[key]]),
)
const cards = computed(() => [
  { label: '学生总数', value: overview.value.studentCount, icon: 'users', tone: 'teal' },
  { label: '近7天有记录', value: overview.value.withRecentRecords, icon: 'activity', tone: 'blue' },
  {
    label: '已有测评记录',
    value: overview.value.withAssessments,
    icon: 'clipboard',
    tone: 'purple',
  },
])
</script>

<template>
  <p v-if="error" class="form-error">{{ error }}</p>
  <div v-if="!route.params.id" class="emotion-directory">
    <div class="page-head">
      <div>
        <h1>学生情绪</h1>
        <p>查看同学的日常情绪记录、AI 对话分析和心理测评变化。</p>
      </div>
    </div>
    <div class="emotion-kpis directory-kpis">
      <article v-for="card in cards" :key="card.label" class="emotion-kpi" :class="card.tone">
        <span class="emotion-kpi-icon"><BaseIcon :name="card.icon" :size="24" /></span>
        <div>
          <p>{{ card.label }}</p>
          <strong>{{ card.value }}<small> 人</small></strong>
        </div>
      </article>
    </div>
    <section class="list-panel emotion-list">
      <div class="list-toolbar emotion-filters">
        <div class="search-box">
          <span>⌕</span><input v-model="keyword" placeholder="搜索姓名或学号" />
        </div>
        <select v-model="college" aria-label="学院">
          <option>全部学院</option>
          <option v-for="item in colleges" :key="item">{{ item }}</option></select
        ><select v-model="teacher" aria-label="负责教师">
          <option>全部老师</option>
          <option v-for="item in teachers" :key="item">{{ item }}</option></select
        ><span class="result-count">共 {{ list.length }} 位学生</span>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>学生</th>
              <th>学院</th>
              <th>负责教师</th>
              <th>最近记录</th>
              <th>近7天记录</th>
              <th>数据来源</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in list" :key="item.id">
              <td>
                <div class="emotion-student-cell">
                  <span class="emotion-student-avatar">{{ item.name?.slice(0, 1) }}</span>
                  <div>
                    <strong>{{ item.name }}</strong><small class="subline">{{ item.number }}</small>
                  </div>
                </div>
              </td>
              <td>{{ item.college }}</td>
              <td>{{ item.teacher }}</td>
              <td>{{ item.last }}</td>
              <td>
                <div class="emotion-activity">
                  <span>{{ item.days }}/7 天</span>
                  <div><i :style="{ width: `${(item.days / 7) * 100}%` }"></i></div>
                </div>
              </td>
              <td>
                <div class="emotion-source-labels">
                  <span v-for="source in item.sources" :key="source"
                    ><i :style="{ background: sourceMap[source] }"></i>{{ source }}</span
                  ><small v-if="!item.sources.length">暂无记录</small>
                </div>
              </td>
              <td>
                <button class="text-button" @click="router.push(`/app/emotions/${item.id}`)">
                  查看分析 →
                </button>
              </td>
            </tr>
            <tr v-if="!list.length">
              <td colspan="7" class="empty">{{ loading ? '加载中…' : '没有符合条件的学生' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
  <StudentEmotionDetail v-else-if="student" :key="student.id" :student="student" />
  <div v-else class="state-panel">
    <h2>{{ loading ? '加载中…' : '未找到学生' }}</h2>
    <RouterLink to="/app/emotions">返回学生列表</RouterLink>
  </div>
</template>
