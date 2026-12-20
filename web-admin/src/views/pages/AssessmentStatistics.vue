<script setup>
import { computed, ref, watch } from 'vue'
import { assessmentCatalog as data } from '../../data/assessmentApi'
import { apiRequest } from '../../data/auth'
import { dayKey } from '../../data/emotions'
import { minimumStatisticGroup } from '../../data/assessmentAdmin'
import InsightChart from '../../components/InsightChart.vue'
import './AssessmentStatistics.css'

const from = ref(dayKey(-29))
const to = ref(dayKey(0))
const scaleId = ref('ALL')
const selectedGroup = ref('')
const valid = computed(
  () => from.value && to.value && from.value <= to.value && to.value <= dayKey(0),
)
const stats = ref({ people: null, count: null, groups: [] })
const error = ref('')
let sequence = 0
watch(
  [from, to, scaleId],
  async () => {
    const current = ++sequence
    if (!valid.value) return
    error.value = ''
    const params = new URLSearchParams({ from: from.value, to: to.value })
    if (scaleId.value !== 'ALL') params.set('scaleId', scaleId.value)
    try {
      const result = await apiRequest('/admin/assessment-statistics?' + params)
      if (current !== sequence) return
      stats.value = {
        people: result.participantCount,
        count: result.assessmentCount,
        groups: result.groups.map((item) => ({
          key: item.scaleVersionId,
          title: item.scaleTitle,
          version:
            'V' +
            (data.scaleVersions.find((version) => version.id === item.scaleVersionId)
              ?.versionNumber || ''),
          people: item.participantCount,
          count: item.assessmentCount,
          distribution: Object.entries(item.resultCounts || {}).map(([name, value]) => ({
            name,
            value,
          })),
        })),
      }
    } catch (exception) {
      if (current === sequence) error.value = exception.message
    }
  },
  { immediate: true },
)
const display = computed(() => stats.value.groups.filter((item) => item.count !== null))
const group = computed(
  () => display.value.find((item) => item.key === selectedGroup.value) || display.value[0],
)
const bars = computed(() => ({
  tooltip: { trigger: 'axis', confine: true },
  grid: { top: 22, left: 130, right: 38, bottom: 28 },
  xAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: '#e9eff6' } } },
  yAxis: {
    type: 'category',
    inverse: true,
    data: display.value.map((item) => `${item.title} ${item.version}`),
    axisLabel: { width: 118, overflow: 'truncate' },
  },
  series: [
    {
      type: 'bar',
      name: '测评次数',
      data: display.value.map((item) => item.count),
      itemStyle: { color: '#668bd0', borderRadius: [0, 6, 6, 0] },
      barMaxWidth: 22,
      label: { show: true, position: 'right' },
    },
  ],
}))
const palette = ['#5c8ed3', '#3aa99b', '#dbae64', '#9475cb', '#d87d83']
const pie = computed(() => ({
  tooltip: { trigger: 'item', confine: true, formatter: '{b}: {c} 次' },
  legend: { bottom: 0, type: 'scroll' },
  series: [
    {
      type: 'pie',
      radius: ['45%', '70%'],
      center: ['50%', '43%'],
      label: { show: false },
      itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 5 },
      data: (group.value?.distribution || []).map((item, index) => ({
        ...item,
        itemStyle: { color: palette[index % palette.length] },
      })),
    },
  ],
}))
</script>

<template>
  <div class="assessment-statistics">
    <p v-if="error" class="assessment-admin-error">{{ error }}</p>
    <section class="assessment-admin-toolbar">
      <span>统计范围</span
      ><input v-model="from" type="date" :max="to" aria-label="统计开始日期" /><span>至</span
      ><input
        v-model="to"
        type="date"
        :min="from"
        :max="dayKey(0)"
        aria-label="统计结束日期"
      /><select v-model="scaleId" aria-label="统计量表">
        <option value="ALL">全部量表</option>
        <option v-for="scale in data.scales" :key="scale.id" :value="scale.id">
          {{ scale.title }}
        </option></select
      ><span v-if="!valid" class="assessment-admin-error">请选择有效日期</span>
    </section>
    <div class="assessment-stat-overview">
      <article>
        <span>测评参与人数</span><strong>{{ stats.people ?? '—' }}</strong
        ><small>去重统计</small>
      </article>
      <article>
        <span>累计测评次数</span><strong>{{ stats.count ?? '—' }}</strong
        ><small>所选范围内</small>
      </article>
      <article>
        <span>可展示版本分组</span><strong>{{ display.length }}</strong
        ><small>按量表版本汇总</small>
      </article>
    </div>
    <div class="assessment-stat-chart-grid">
      <section class="assessment-admin-panel">
        <h2>各量表完成次数</h2>
        <p>按量表及版本统计参与情况</p>
        <div class="assessment-stat-chart">
          <InsightChart
            :option="bars"
            :empty="!display.length"
            label="各量表测评完成次数"
            empty-text="暂无可展示的统计分组"
          />
        </div>
      </section>
      <section class="assessment-admin-panel">
        <div class="assessment-stat-chart-head">
          <div>
            <h2>结果分布</h2>
            <p>仅显示符合汇总条件的区间</p>
          </div>
          <select v-if="display.length" v-model="selectedGroup" aria-label="结果分布量表">
            <option value="">默认分组</option>
            <option v-for="item in display" :key="item.key" :value="item.key">
              {{ item.title }} {{ item.version }}
            </option>
          </select>
        </div>
        <div class="assessment-stat-chart">
          <InsightChart
            :option="pie"
            :empty="!group?.distribution.length"
            label="测评结果匿名分布"
            empty-text="暂无可展示的结果区间"
          />
        </div>
      </section>
    </div>
    <section class="assessment-admin-panel">
      <h2>量表统计明细</h2>
      <p>汇总分组至少包含 {{ minimumStatisticGroup }} 位不同学生；较小分组以 — 表示。</p>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>量表</th>
              <th>版本</th>
              <th>参与人数</th>
              <th>完成次数</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in stats.groups" :key="item.key">
              <td>{{ item.title }}</td>
              <td>{{ item.version }}</td>
              <td>{{ item.people ?? '—' }}</td>
              <td>{{ item.count ?? '—' }}</td>
            </tr>
            <tr v-if="!stats.groups.length">
              <td colspan="4" class="empty">所选范围暂无测评记录</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
