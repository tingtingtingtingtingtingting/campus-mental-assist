<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import { allPages } from '../../data/assessmentApi'
import { businessDate, comparableAssessments, emotionSources } from '../../data/assessmentContract'
import { dayKey } from '../../data/emotions'
import {
  assessmentOption,
  dateRange,
  distributionOption,
  emotionAnalytics,
  emotionColor,
  modalityLabels,
  sourceColors,
  sourcesOption,
  trendOption,
} from '../../data/emotionAnalytics'
import InsightChart from '../../components/InsightChart.vue'
import EmotionAnalysisPanel from '../../components/EmotionAnalysisPanel.vue'
import { buildAnalysisSnapshot } from '../../data/emotionAnalysis'
import BaseIcon from '../../components/BaseIcon.vue'
import './StudentEmotionDetail.css'

const props = defineProps({ student: { type: Object, required: true } })
const router = useRouter()
const period = ref('近30天')
const from = ref(dayKey(-29))
const to = ref(dayKey(0))
const selectedDay = ref(dayKey(0))
const calendarMonth = ref(dayKey(0).slice(0, 7))
const selectedSources = ref(Object.keys(emotionSources))
const selectedVersion = ref('')
const observation = ref('')
const error = ref('')
const allRecords = ref([])
const dayRecords = ref([])
const calendarResponse = ref([])
const observations = ref([])
let chartSequence = 0
let daySequence = 0
let calendarSequence = 0
const path = '/staff/students/' + encodeURIComponent(props.student.id)

const dates = computed(() => dateRange(period.value, from.value, to.value))
watch(
  dates,
  async (range) => {
    const sequence = ++chartSequence
    if (!range.length) {
      allRecords.value = []
      return
    }
    try {
      const rows = await allPages(path + '/emotion-records', { from: range[0], to: range.at(-1) })
      if (sequence === chartSequence) allRecords.value = rows
    } catch (exception) {
      if (sequence === chartSequence) {
        allRecords.value = []
        error.value = exception.message
      }
    }
  },
  { immediate: true },
)
watch(
  selectedDay,
  async (day) => {
    const sequence = ++daySequence
    try {
      const rows = await allPages(path + '/emotion-records', { from: day, to: day })
      if (sequence === daySequence) dayRecords.value = rows
    } catch (exception) {
      if (sequence === daySequence) {
        dayRecords.value = []
        error.value = exception.message
      }
    }
  },
  { immediate: true },
)
watch(
  [calendarMonth, selectedSources],
  async () => {
    const sequence = ++calendarSequence
    const params = new URLSearchParams({ month: calendarMonth.value })
    for (const source of selectedSources.value.length ? selectedSources.value : ['NONE'])
      params.append('source', source)
    try {
      const result = await apiRequest(path + '/emotion-calendar?' + params)
      if (sequence === calendarSequence) calendarResponse.value = result.days
    } catch (exception) {
      if (sequence === calendarSequence) {
        calendarResponse.value = []
        error.value = exception.message
      }
    }
  },
  { immediate: true },
)
async function loadObservations() {
  try {
    observations.value = (await allPages(path + '/observations')).map((item) => ({
      ...item,
      time: new Date(item.createdAt).toLocaleString('zh-CN'),
    }))
  } catch (exception) {
    error.value = exception.message
  }
}
loadObservations()
const filtered = computed(() =>
  allRecords.value.filter((item) => selectedSources.value.includes(item.source)),
)
const analytics = computed(() => emotionAnalytics(filtered.value, dates.value))
const chartRecords = computed(() =>
  filtered.value.filter((item) => dates.value.includes(businessDate(item.recordedAt))),
)
const assessments = computed(() => {
  return chartRecords.value
    .filter((item) => item.source === 'ASSESSMENT' && item.assessment)
    .map((item) => item.assessment)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
})
const versions = computed(() => [
  ...new Map(
    assessments.value
      .filter((item) => item.scaleVersionId)
      .map((item) => [item.scaleVersionId, item]),
  ).values(),
])
const currentAssessment = computed(() =>
  assessments.value.find((item) => item.scaleVersionId === selectedVersion.value),
)
const comparable = computed(() => comparableAssessments(assessments.value, currentAssessment.value))
const measurementChart = computed(() => assessmentOption(comparable.value))
const trendChart = computed(() => trendOption(analytics.value))
const sourceChart = computed(() => sourcesOption(analytics.value))
const distributionChart = computed(() => distributionOption(analytics.value))
const analysisSnapshot = computed(() =>
  buildAnalysisSnapshot(analytics.value, assessments.value, selectedSources.value),
)
const emotionalCount = computed(() =>
  analytics.value.distribution.reduce((sum, item) => sum + item.value, 0),
)
const canOpenArchive = computed(() => props.student.archiveAccessible)
const kpis = computed(() => [
  {
    label: '记录总数',
    value: analytics.value.recordCount,
    unit: '条',
    icon: 'activity',
    tone: 'teal',
    note: '所选范围、所选来源',
  },
  {
    label: '有记录的天数',
    value: analytics.value.observedDays,
    unit: '天',
    icon: 'calendar',
    tone: 'blue',
    note: `${dates.value.length} 天内`,
  },
  {
    label: '出现最多的情绪',
    value: analytics.value.distribution[0]?.name || '暂无',
    unit: '',
    icon: 'heart',
    tone: 'amber',
    note: analytics.value.distribution[0]
      ? `${analytics.value.distribution[0].value} 条表达`
      : '暂无情绪类别记录',
  },
  {
    label: '心理测评',
    value: assessments.value.length,
    unit: '次',
    icon: 'clipboard',
    tone: 'purple',
    note: assessments.value[0]
      ? `最近 ${businessDate(assessments.value[0].submittedAt)}`
      : '暂无测评',
  },
])
const selectedRecords = computed(() =>
  dayRecords.value
    .filter((item) => selectedSources.value.includes(item.source))
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)),
)
const calendar = computed(() => {
  const first = new Date(`${calendarMonth.value}-01T00:00:00Z`)
  const padding = (first.getUTCDay() + 6) % 7
  const end = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return Array.from({ length: Math.ceil((padding + end) / 7) * 7 }, (_, index) => {
    const date = new Date(first.getTime() + (index - padding) * 86400000)
    const key = date.toISOString().slice(0, 10)
    const summary = calendarResponse.value.find((item) => item.date === key)
    const labels = Object.keys(summary?.labelCounts || {})
    return {
      key,
      label: date.getUTCDate(),
      current: key.slice(0, 7) === calendarMonth.value,
      count: summary?.recordCount || 0,
      colors: labels.length
        ? labels.slice(0, 4).map(emotionColor)
        : Object.keys(summary?.sourceCounts || {}).map((source) => sourceColors[source]),
    }
  })
})
watch(
  versions,
  (rows) => {
    if (!rows.some((item) => item.scaleVersionId === selectedVersion.value))
      selectedVersion.value = rows[0]?.scaleVersionId || ''
  },
  { immediate: true },
)
watch(dates, (range) => {
  if (range.length && !range.includes(selectedDay.value)) selectDay(range.at(-1))
})

function selectDay(date) {
  if (!date || date > dayKey(0)) return
  selectedDay.value = date
  calendarMonth.value = date.slice(0, 7)
}
function selectChartDay(params) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(params.name)) selectDay(params.name)
}
function selectAssessmentPoint(params) {
  const row = comparable.value[params.dataIndex]
  if (row) selectDay(businessDate(row.submittedAt))
}
function moveMonth(delta) {
  const date = new Date(`${calendarMonth.value}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + delta)
  const month = date.toISOString().slice(0, 7)
  if (month <= dayKey(0).slice(0, 7)) calendarMonth.value = month
}
function toggleSource(source) {
  selectedSources.value = selectedSources.value.includes(source)
    ? selectedSources.value.filter((item) => item !== source)
    : [...selectedSources.value, source]
}
function assessmentFor(record) {
  return record.assessment || null
}
function displayTime(time) {
  return new Date(new Date(time).getTime() + 8 * 3600000).toISOString().slice(11, 16)
}
async function saveObservation() {
  const text = observation.value.trim()
  if (!text) return
  try {
    await apiRequest(path + '/observations', { method: 'POST', body: { text } })
    observation.value = ''
    await loadObservations()
  } catch (exception) {
    error.value = exception.message
  }
}
</script>

<template>
  <div class="emotion-detail">
    <p v-if="error" class="form-error">{{ error }}</p>
    <button class="back-link" @click="router.push('/app/emotions')">← 返回学生列表</button>
    <header class="emotion-profile-banner">
      <div class="emotion-profile-info">
        <span class="emotion-profile-avatar">{{ student.name?.slice(0, 1) }}</span>
        <div>
          <div class="emotion-profile-meta">{{ student.college }} · {{ student.number }}</div>
          <h1>{{ student.name }}的情绪变化</h1>
          <p>负责教师 {{ student.teacher }} <span>·</span> 最近记录 {{ student.last }}</p>
        </div>
      </div>
      <RouterLink
        v-if="canOpenArchive"
        class="emotion-archive-link"
        :to="`/app/students/${student.id}`"
        ><BaseIcon name="users" /> 查看学生档案 →</RouterLink
      >
    </header>
    <section class="emotion-control-bar">
      <div class="emotion-period">
        <BaseIcon name="calendar" :size="20" /><span>时间范围</span>
        <div class="emotion-segments">
          <button
            v-for="item in ['近7天', '近30天', '自定义']"
            :key="item"
            :class="{ active: period === item }"
            @click="period = item"
          >
            {{ item }}
          </button>
        </div>
      </div>
      <div v-if="period === '自定义'" class="emotion-custom-dates">
        <input v-model="from" type="date" :max="to" aria-label="开始日期" /><span>至</span
        ><input v-model="to" type="date" :min="from" :max="dayKey(0)" aria-label="结束日期" />
      </div>
      <span v-if="dates.length" class="emotion-date-caption"
        >{{ dates[0] }} — {{ dates.at(-1) }}</span
      ><span v-else class="emotion-date-error">请选择有效日期（最多365天）</span>
      <div class="emotion-source-control">
        <span>数据来源</span
        ><button
          v-for="(label, key) in emotionSources"
          :key="key"
          :class="{ active: selectedSources.includes(key) }"
          :style="{ '--source': sourceColors[key] }"
          :aria-pressed="selectedSources.includes(key)"
          @click="toggleSource(key)"
        >
          <i></i>{{ label }}
        </button>
      </div>
    </section>
    <div class="emotion-kpis">
      <article v-for="card in kpis" :key="card.label" class="emotion-kpi" :class="card.tone">
        <span class="emotion-kpi-icon"><BaseIcon :name="card.icon" :size="23" /></span>
        <div>
          <p>{{ card.label }}</p>
          <strong
            >{{ card.value }}<small> {{ card.unit }}</small></strong
          ><span>{{ card.note }}</span>
        </div>
      </article>
    </div>
    <div class="emotion-chart-grid">
      <section class="emotion-card emotion-wide-card">
        <div class="emotion-card-head">
          <div>
            <h2>情绪变化趋势</h2>
            <p>每日不同情绪类别的表达次数 · 点击数据点查看当天记录</p>
          </div>
          <span class="emotion-card-tag teal">情绪频次</span>
        </div>
        <div class="emotion-chart-box trend-chart">
          <InsightChart
            :option="trendChart"
            :empty="!analytics.distribution.length"
            label="情绪频次折线图"
            empty-text="当前范围暂无情绪标签记录"
            @select="selectChartDay"
          />
        </div>
      </section>
      <section class="emotion-card">
        <div class="emotion-card-head">
          <div>
            <h2>情绪分布</h2>
            <p>各情绪类别的占比</p>
          </div>
          <span class="emotion-card-tag purple">{{ analytics.distribution.length }} 类</span>
        </div>
        <div class="emotion-chart-box emotion-donut">
          <InsightChart
            :option="distributionChart"
            :empty="!emotionalCount"
            label="情绪占比环形图"
          />
          <div v-if="emotionalCount" class="emotion-donut-center">
            <strong>{{ emotionalCount }}</strong><small>情绪记录</small>
          </div>
        </div>
      </section>
      <section class="emotion-card emotion-source-chart-card">
        <div class="emotion-card-head">
          <div>
            <h2>每日来源统计</h2>
            <p>AI 对话、树洞、主动填报及测评的记录数量</p>
          </div>
          <span class="emotion-card-tag blue">{{ analytics.recordCount }} 条</span>
        </div>
        <div class="emotion-chart-box sources-chart">
          <InsightChart
            :option="sourceChart"
            :empty="!analytics.recordCount"
            label="每日来源堆叠柱状图"
            @select="selectChartDay"
          />
        </div>
      </section>
    </div>
    <section class="emotion-card emotion-measurement-card">
      <div class="emotion-card-head">
        <div>
          <h2><BaseIcon name="clipboard" :size="21" /> 心理测评趋势</h2>
          <p>同一量表版本的分数变化，支持切换量表</p>
        </div>
        <select v-if="versions.length" v-model="selectedVersion" aria-label="选择量表版本">
          <option v-for="item in versions" :key="item.scaleVersionId" :value="item.scaleVersionId">
            {{ item.scaleTitle }} · {{ item.scaleVersionId }}
          </option>
        </select>
      </div>
      <div class="emotion-measurement-layout">
        <div class="emotion-chart-box measurement-chart">
          <InsightChart
            :option="measurementChart"
            :empty="!comparable.length"
            label="心理测评得分趋势图"
            empty-text="暂无可比较的同版本测评"
            @select="selectAssessmentPoint"
          />
        </div>
        <div class="emotion-measurement-list">
          <h3>
            测评记录 <span>{{ assessments.length }} 次</span>
          </h3>
          <button
            v-for="item in assessments"
            :key="item.id"
            class="emotion-measurement-row"
            @click="selectDay(businessDate(item.submittedAt))"
          >
            <span
              ><strong>{{ item.scaleTitle }}</strong
              ><small
                >{{ businessDate(item.submittedAt) }} · {{ item.resultLabel || '已完成' }}</small
              ></span
            ><span class="emotion-score"
              >{{ item.score
              }}<small v-if="item.maxScore !== null"> / {{ item.maxScore }}</small></span
            >
          </button>
          <div v-if="!assessments.length" class="emotion-blank">当前范围内暂无测评记录</div>
        </div>
      </div>
    </section>
    <div class="emotion-bottom-grid">
      <section class="emotion-card">
        <div class="emotion-card-head">
          <div>
            <h2>情绪日历</h2>
            <p>颜色代表当天记录的情绪类别或来源</p>
          </div>
          <div class="emotion-month-nav">
            <button aria-label="上个月" @click="moveMonth(-1)">‹</button
            ><strong>{{ calendarMonth }}</strong
            ><button
              aria-label="下个月"
              :disabled="calendarMonth >= dayKey(0).slice(0, 7)"
              @click="moveMonth(1)"
            >
              ›
            </button>
          </div>
        </div>
        <div class="emotion-calendar">
          <span
            v-for="day in ['一', '二', '三', '四', '五', '六', '日']"
            :key="day"
            class="emotion-weekday"
            >{{ day }}</span><button
            v-for="item in calendar"
            :key="item.key"
            :class="{
              selected: selectedDay === item.key,
              muted: !item.current,
              filled: item.count,
            }"
            :disabled="item.key > dayKey(0)"
            :aria-label="`${item.key}，${item.count} 条记录`"
            @click="selectDay(item.key)"
          >
            <strong>{{ item.label }}</strong>
            <div class="emotion-calendar-dots">
              <i
                v-for="(color, index) in item.colors"
                :key="index"
                :style="{ background: color }"
              ></i>
            </div>
          </button>
        </div>
      </section>
      <section class="emotion-card">
        <div class="emotion-card-head">
          <div>
            <h2>{{ selectedDay }} 的记录</h2>
            <p>情绪、来源与测评摘要</p>
          </div>
          <span class="emotion-card-tag blue">{{ selectedRecords.length }} 条</span>
        </div>
        <div class="emotion-detail-records">
          <article
            v-for="record in selectedRecords"
            :key="record.id"
            class="emotion-record-item"
            :style="{ '--record-color': sourceColors[record.source] }"
          >
            <span class="emotion-record-marker"></span>
            <div>
              <div class="emotion-record-heading">
                <span class="emotion-source-badge">{{
                  emotionSources[record.source]
                }}</span><strong>{{
                  record.label || assessmentFor(record)?.resultLabel || '记录'
                }}</strong
                ><time>{{ displayTime(record.recordedAt) }}</time>
              </div>
              <p>{{ record.summary }}</p>
              <small v-if="assessmentFor(record)"
                >得分 {{ assessmentFor(record).score }} /
                {{ assessmentFor(record).maxScore }}</small
              ><small v-else
                >{{ modalityLabels[record.modality] || '日常记录'
                }}<template v-if="record.intensity !== null">
                  · 记录强度 {{ record.intensity }}/5</template
                ></small
              >
            </div>
          </article>
          <div v-if="!selectedRecords.length" class="emotion-blank">该日没有符合条件的记录</div>
        </div>
      </section>
    </div>
    <section class="emotion-card emotion-observation-card">
      <div class="emotion-card-head">
        <div>
          <h2>教师观察记录</h2>
          <p>记录人工观察及后续联系安排</p>
        </div>
        <BaseIcon name="message" :size="25" />
      </div>
      <textarea v-model="observation" placeholder="填写本次观察内容…" rows="3"></textarea>
      <div class="emotion-observation-actions">
        <span>AI 情绪识别与自助测评仅供辅助观察。</span
        ><button class="primary" :disabled="!observation.trim()" @click="saveObservation">
          保存观察
        </button>
      </div>
      <article v-for="(item, index) in observations" :key="index" class="emotion-observation-entry">
        <strong>{{ item.author }}</strong><time>{{ item.time }}</time>
        <p>{{ item.text }}</p>
      </article>
    </section>
    <EmotionAnalysisPanel :key="student.id" :snapshot="analysisSnapshot" statistics-only />
  </div>
</template>
