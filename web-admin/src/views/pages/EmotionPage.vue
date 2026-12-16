<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { data, persist } from '../../data/store'
import { dayKey, emotionDays } from '../../data/emotions'
import { canAccessStudent, session } from '../../data/auth'
import { canReadRecord } from '../../data/permissions'
import EmotionTimeline from '../../components/EmotionTimeline.vue'
import './EmotionPage.css'

const route = useRoute()
const router = useRouter()
const keyword = ref('')
const college = ref('全部学院')
const teacher = ref('全部老师')
const period = ref('近7天')
const from = ref('')
const to = ref('')
const selectedDay = ref(dayKey(0))
const selectedSources = ref(['AI 对话', '树洞', '主动填报', '测评'])
const observation = ref('')
const sourceOptions = ['AI 对话', '树洞', '主动填报', '测评']
const sourceColors = { 'AI 对话': '#168f92', 树洞: '#8b72c9', 主动填报: '#e6a64b', 测评: '#5684d6' }
const monthLabel = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })

const accessibleStudents = computed(() => (canAccessStudent() ? data.emotions : []))
const student = computed(() => accessibleStudents.value.find((item) => item.id === route.params.id))
const colleges = computed(() => [...new Set(accessibleStudents.value.map((item) => item.college))])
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
const emptyCount = computed(() => accessibleStudents.value.filter((item) => item.days === 0).length)

const offsets = computed(() => {
  if (period.value === '自定义' && from.value && to.value) {
    const first = new Date(`${from.value}T12:00:00`)
    const last = new Date(`${to.value}T12:00:00`)
    const today = new Date()
    today.setHours(12, 0, 0, 0)
    const count = Math.min(60, Math.max(0, Math.round((last - first) / 86400000) + 1))
    return Array.from({ length: count }, (_, index) =>
      Math.round((first.getTime() + index * 86400000 - today.getTime()) / 86400000),
    )
  }
  const length = period.value === '近30天' ? 30 : 7
  return Array.from({ length }, (_, index) => index - length + 1)
})

const days = computed(() =>
  offsets.value.map((offset) => {
    const original = emotionDays[student.value?.id]?.find((item) => item.offset === offset)
    const filteredRecords = original?.records.filter((record) =>
      selectedSources.value.includes(record.source),
    )
    if (!filteredRecords?.length) return { key: dayKey(offset), entry: null }
    return {
      key: dayKey(offset),
      entry: { ...original, records: filteredRecords, count: filteredRecords.length },
    }
  }),
)
const canOpenArchive = computed(() =>
  data.students.some((item) => item.id === student.value?.id && canReadRecord('students', item)),
)
const selectedRecords = computed(() => {
  const entry = emotionDays[student.value?.id]?.find(
    (item) => dayKey(item.offset) === selectedDay.value,
  )
  return entry?.records.filter((record) => selectedSources.value.includes(record.source)) ?? []
})
const calendar = computed(() => {
  const today = new Date()
  const first = new Date(today.getFullYear(), today.getMonth(), 1)
  const padding = (first.getDay() + 6) % 7
  const cellCount =
    Math.ceil((padding + new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()) / 7) * 7
  return Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(first)
    date.setDate(1 + index - padding)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const entry = emotionDays[student.value?.id]?.find((item) => dayKey(item.offset) === key)
    return {
      key,
      label: date.getDate(),
      current: date.getMonth() === today.getMonth(),
      has: !!entry,
      count: entry?.records.length || 0,
    }
  })
})

watch(student, () => {
  selectedDay.value = dayKey(0)
  observation.value = ''
})

function toggleSource(source) {
  selectedSources.value = selectedSources.value.includes(source)
    ? selectedSources.value.filter((item) => item !== source)
    : [...selectedSources.value, source]
}

function saveObservation() {
  if (!student.value || !observation.value.trim()) return
  student.value.observations ??= []
  student.value.observations.unshift({
    text: observation.value.trim(),
    author: session.user?.name ?? '心理教师',
    time: new Date().toLocaleString('zh-CN'),
  })
  persist()
  observation.value = ''
}
</script>

<template>
  <template v-if="!route.params.id">
    <div class="page-head">
      <div>
        <div class="eyebrow">学生支持 · 情绪观察</div>
        <h1>学生情绪</h1>
        <p>从情绪记录中发现变化，再结合实际情况决定是否联系学生。</p>
      </div>
    </div>

    <div class="emotion-summary">
      <div>
        <strong>{{ accessibleStudents.length }}</strong><span>学生总数</span>
      </div>
      <div>
        <strong>{{ recentCount }}</strong><span>近期有记录</span>
      </div>
      <div>
        <strong>{{ emptyCount }}</strong><span>暂无记录</span>
      </div>
    </div>

    <div class="list-panel">
      <div class="list-toolbar emotion-filters">
        <div class="search-box">
          <span>⌕</span><input v-model="keyword" placeholder="搜索姓名或学号" />
        </div>
        <select v-model="college">
          <option>全部学院</option>
          <option v-for="item in colleges" :key="item">{{ item }}</option>
        </select>
        <select v-model="teacher">
          <option>全部老师</option>
          <option v-for="item in teachers" :key="item">{{ item }}</option>
        </select>
        <span class="result-count">共 {{ list.length }} 位学生</span>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>学生</th>
              <th>学院</th>
              <th>负责老师</th>
              <th>最近记录</th>
              <th>近 7 天记录天数</th>
              <th>记录来源</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in list" :key="item.id">
              <td class="primary-cell">
                {{ item.name }}<small class="subline">{{ item.number }}</small>
              </td>
              <td>{{ item.college }}</td>
              <td>{{ item.teacher }}</td>
              <td>{{ item.last }}</td>
              <td>{{ item.days }}</td>
              <td>{{ item.sources.join('、') || '暂无记录' }}</td>
              <td>
                <button class="text-button" @click="router.push(`/app/emotions/${item.id}`)">
                  查看趋势 →
                </button>
              </td>
            </tr>
            <tr v-if="!list.length">
              <td colspan="7" class="empty">没有符合条件的学生</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </template>

  <template v-else-if="student">
    <div class="page-head">
      <div>
        <button class="back-link" @click="router.push('/app/emotions')">← 返回学生列表</button>
        <h1>{{ student.name }}的情绪变化</h1>
        <p>{{ student.number }} · {{ student.college }} · 负责老师 {{ student.teacher }}</p>
      </div>
      <RouterLink v-if="canOpenArchive" class="secondary" :to="`/app/students/${student.id}`"
        >查看学生档案 →</RouterLink
      >
    </div>

    <div class="emotion-layout">
      <section class="panel emotion-main">
        <div class="panel-head">
          <div>
            <h3>情绪记录时间轴</h3>
            <p>逐条展示不同来源的记录与每日数量</p>
          </div>
          <div class="periods">
            <button
              v-for="item in ['近7天', '近30天', '自定义']"
              :key="item"
              :class="{ selected: period === item }"
              @click="period = item"
            >
              {{ item }}
            </button>
          </div>
        </div>
        <div v-if="period === '自定义'" class="date-controls">
          <input v-model="from" type="date" /><span>至</span><input v-model="to" type="date" />
        </div>
        <div class="source-pills" aria-label="记录来源筛选">
          <button
            v-for="item in sourceOptions"
            :key="item"
            :class="{ selected: selectedSources.includes(item) }"
            @click="toggleSource(item)"
          >
            <i :style="{ background: sourceColors[item] }"></i>{{ item }}
          </button>
        </div>
        <EmotionTimeline
          :days="days"
          :selected-day="selectedDay"
          @select-day="selectedDay = $event"
        />
        <div class="info-strip">
          AI 情绪分析仅供辅助观察，不代表医疗诊断。不同来源的强度由服务端按统一规则映射。
        </div>
      </section>

      <aside class="panel emotion-side">
        <h3>最近变化</h3>
        <p>{{ student.change }}</p>
        <div class="mini-divider"></div>
        <h3>老师观察</h3>
        <textarea v-model="observation" placeholder="记录观察与后续安排"></textarea>
        <button class="primary" @click="saveObservation">保存观察</button>
        <div v-for="(item, index) in student.observations || []" :key="index" class="observation">
          <strong>{{ item.author }}</strong><small>{{ item.time }}</small>
          <p>{{ item.text }}</p>
        </div>
      </aside>
    </div>

    <div class="emotion-layout lower">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>
              情绪日历 <span class="calendar-month">{{ monthLabel }}</span>
            </h3>
            <p>选择日期查看当天记录</p>
          </div>
        </div>
        <div class="calendar-grid">
          <span
            v-for="item in ['一', '二', '三', '四', '五', '六', '日']"
            :key="item"
            class="weekday"
            >{{ item }}</span
          >
          <button
            v-for="item in calendar"
            :key="item.key"
            :class="{ selected: item.key === selectedDay, muted: !item.current, has: item.has }"
            :style="
              item.has ? { '--heat-opacity': Math.min(0.1 + item.count * 0.12, 0.5) } : undefined
            "
            @click="selectedDay = item.key"
          >
            {{ item.label }}<i v-if="item.has"></i>
          </button>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>{{ selectedDay }} · 来源明细</h3>
            <p>记录时间、来源及简短解释</p>
          </div>
        </div>
        <div v-if="!selectedRecords.length" class="detail-empty">该日没有符合筛选条件的记录</div>
        <div v-for="(record, index) in selectedRecords" :key="index" class="emotion-record">
          <div>
            <span
              class="badge source-badge"
              :style="{ '--source-color': sourceColors[record.source] }"
              >{{ record.source }}</span><strong>{{ record.label }}</strong
            ><time>{{ record.time }}</time>
          </div>
          <p>{{ record.summary }}</p>
          <small>{{ record.modality || '主动记录' }} · 强度 {{ record.intensity }}</small>
        </div>
      </section>
    </div>
  </template>
  <div v-else class="state-panel">
    <h2>未找到学生</h2>
    <RouterLink to="/app/emotions">返回学生列表</RouterLink>
  </div>
</template>
