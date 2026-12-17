<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { data } from '../../data/store'
import { studentEmotionView } from '../../data/emotions'
import { canAccessStudent } from '../../data/auth'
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
const accessibleStudents = computed(() => {
  if (!canAccessStudent()) return []
  const profiles = new Map(data.emotions.map((item) => [item.id, item]))
  for (const account of data.accounts) {
    profiles.set(account.id, {
      ...profiles.get(account.id),
      ...account,
      teacher: profiles.get(account.id)?.teacher || '未分配',
    })
  }
  return [...profiles.values()].map((profile) => studentEmotionView(profile, data.emotionRecords))
})
const student = computed(() => accessibleStudents.value.find((item) => item.id === route.params.id))
const colleges = computed(() =>
  [...new Set(accessibleStudents.value.map((item) => item.college))].filter(Boolean),
)
const teachers = computed(() => [...new Set(accessibleStudents.value.map((item) => item.teacher))])
const list = computed(() =>
  accessibleStudents.value.filter(
    (item) =>
      (!keyword.value || `${item.name}${item.number}`.includes(keyword.value.trim())) &&
      (college.value === '全部学院' || item.college === college.value) &&
      (teacher.value === '全部老师' || item.teacher === teacher.value),
  ),
)
const recentCount = computed(() => accessibleStudents.value.filter((item) => item.days > 0).length)
const withAssessment = computed(
  () =>
    new Set(
      data.emotionRecords
        .filter(
          (item) =>
            item.source === 'ASSESSMENT' &&
            item.visibility === 'STUDENT_AND_TEACHER' &&
            accessibleStudents.value.some((student) => student.id === item.studentId),
        )
        .map((item) => item.studentId),
    ).size,
)
const sourceMap = Object.fromEntries(
  Object.entries(emotionSources).map(([key, label]) => [label, sourceColors[key]]),
)
const cards = computed(() => [
  { label: '学生总数', value: accessibleStudents.value.length, icon: 'users', tone: 'teal' },
  { label: '近7天有记录', value: recentCount.value, icon: 'activity', tone: 'blue' },
  { label: '已有测评记录', value: withAssessment.value, icon: 'clipboard', tone: 'purple' },
])
</script>

<template>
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
                    <strong>{{ item.name }}</strong
                    ><small class="subline">{{ item.number }}</small>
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
              <td colspan="7" class="empty">没有符合条件的学生</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
  <StudentEmotionDetail v-else-if="student" :student="student" />
  <div v-else class="state-panel">
    <h2>未找到学生</h2>
    <RouterLink to="/app/emotions">返回学生列表</RouterLink>
  </div>
</template>
