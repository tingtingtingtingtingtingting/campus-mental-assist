<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { emotionSources } from '../data/assessmentContract'
import { requestEmotionAnalysis, createStatisticsReport } from '../data/emotionAnalysis'
import BaseIcon from './BaseIcon.vue'
import './EmotionAnalysisPanel.css'

const props = defineProps({ snapshot: { type: Object, required: true }, statisticsOnly: Boolean })
const result = ref(null)
const loading = ref(false)
const error = ref('')
const generatedAt = ref('')
let controller
const sourceText = computed(
  () => props.snapshot.selectedSources.map((key) => emotionSources[key]).join('、') || '未选择来源',
)
const sections = computed(() =>
  result.value
    ? [
        {
          title: '情绪变化与记录依据',
          icon: 'activity',
          tone: 'teal',
          items: result.value.report.findings,
        },
        {
          title: '心理测评观察',
          icon: 'clipboard',
          tone: 'blue',
          items: result.value.report.assessment,
        },
        {
          title: '后续关注建议',
          icon: 'heart',
          tone: 'amber',
          items: result.value.report.suggestions,
        },
        {
          title: '数据范围与限制',
          icon: 'book',
          tone: 'purple',
          items: result.value.report.limitations,
        },
      ]
    : [],
)

function reset() {
  controller?.abort()
  controller = null
  result.value = null
  error.value = ''
  loading.value = false
  generatedAt.value = ''
}

watch(() => JSON.stringify(props.snapshot), reset)
onBeforeUnmount(reset)

async function generate() {
  if (!props.snapshot.recordCount || loading.value) return
  const snapshot = JSON.parse(JSON.stringify(props.snapshot))
  const current = new AbortController()
  controller = current
  loading.value = true
  error.value = ''
  try {
    const analysis = props.statisticsOnly
      ? { mode: 'statistics', report: createStatisticsReport(snapshot) }
      : await requestEmotionAnalysis(snapshot, current.signal)
    if (controller !== current) return
    result.value = analysis
    generatedAt.value = new Date().toLocaleString('zh-CN')
  } catch (err) {
    if (controller === current) error.value = err.message || '分析生成失败，请重试。'
  } finally {
    if (controller === current) {
      controller = null
      loading.value = false
    }
  }
}

function showStatistics() {
  result.value = { mode: 'statistics', report: createStatisticsReport(props.snapshot) }
  generatedAt.value = new Date().toLocaleString('zh-CN')
  error.value = ''
}
</script>

<template>
  <section class="emotion-analysis-panel" aria-labelledby="emotion-analysis-title">
    <header class="emotion-analysis-header">
      <div class="emotion-analysis-heading">
        <span class="emotion-analysis-icon"><BaseIcon name="sparkles" :size="28" /></span>
        <div>
          <h2 id="emotion-analysis-title">AI 情绪分析</h2>
          <p>综合情绪趋势、来源及测评数据，为教师提供观察报告。</p>
        </div>
      </div>
      <button
        class="emotion-analysis-generate"
        :disabled="loading || !snapshot.recordCount"
        @click="generate"
      >
        <span v-if="loading" class="emotion-analysis-spinner"></span
        ><BaseIcon v-else name="sparkles" :size="19" />
        {{
          loading
            ? '正在生成分析…'
            : result
              ? '重新生成'
              : statisticsOnly
                ? '生成统计摘要'
                : '生成分析报告'
        }}
      </button>
    </header>
    <div class="emotion-analysis-scope">
      <div>
        <BaseIcon name="calendar" /><span
          >分析范围<strong>{{
            snapshot.startDate && snapshot.endDate
              ? `${snapshot.startDate} — ${snapshot.endDate}`
              : '请选择有效时间范围'
          }}</strong></span
        >
      </div>
      <div>
        <BaseIcon name="activity" /><span
          >数据依据<strong
            >{{ snapshot.recordCount }} 条记录 · {{ snapshot.observedDays }} 天</strong
          ></span
        >
      </div>
      <div>
        <BaseIcon name="clipboard" /><span
          >心理测评<strong>{{ snapshot.assessmentCount }} 次测评</strong></span
        >
      </div>
    </div>
    <p class="emotion-analysis-source">选定来源 · {{ sourceText }}</p>

    <div v-if="loading" class="emotion-analysis-state" role="status">
      <span class="emotion-analysis-large-spinner"></span>
      <strong>正在整理图表统计并生成报告</strong>
      <p>分析结果将对应当前所选范围。</p>
      <button class="text-button" @click="reset">取消分析</button>
    </div>
    <div v-else-if="error" class="emotion-analysis-state emotion-analysis-error" role="alert">
      <strong>分析暂未完成</strong>
      <p>{{ error }}</p>
      <div class="emotion-analysis-retry">
        <button class="secondary" @click="showStatistics">查看统计摘要</button
        ><button class="primary" @click="generate">重试分析</button>
      </div>
    </div>
    <template v-else-if="result">
      <div class="emotion-analysis-overview">
        <div class="emotion-analysis-report-title">
          <span><BaseIcon name="sparkles" :size="19" /> 综合观察结论</span
          ><span class="emotion-analysis-mode">{{
            result.mode === 'ai' ? 'DeepSeek-R1 分析' : '统计摘要'
          }}</span>
        </div>
        <p>{{ result.report.overview }}</p>
      </div>
      <div class="emotion-analysis-grid">
        <article
          v-for="section in sections"
          :key="section.title"
          class="emotion-analysis-section"
          :class="section.tone"
        >
          <h3>
            <span><BaseIcon :name="section.icon" :size="21" /></span>{{ section.title }}
          </h3>
          <ul>
            <li v-for="(item, index) in section.items" :key="index">{{ item }}</li>
          </ul>
        </article>
      </div>
      <footer class="emotion-analysis-footer">
        <span>报告供教师辅助观察及专业判断。</span><time>生成时间 {{ generatedAt }}</time>
      </footer>
    </template>
    <div v-else class="emotion-analysis-state">
      <div class="emotion-analysis-empty-icon"><BaseIcon name="clipboard" :size="30" /></div>
      <strong>{{
        snapshot.recordCount ? '准备生成情绪观察报告' : '当前范围暂无可分析的数据'
      }}</strong>
      <p>
        {{
          snapshot.recordCount
            ? '点击生成分析报告，查看数据变化、测评情况及关注建议。'
            : '请调整时间范围或数据来源，选择有记录的日期。'
        }}
      </p>
    </div>
  </section>
</template>
