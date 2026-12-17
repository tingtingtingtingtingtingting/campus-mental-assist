import { businessDate, emotionSources, summarizeEmotionDay } from './assessmentContract'
import { dayKey } from './emotions'

export const sourceColors = {
  AI_CHAT: '#249d93',
  TREE_POST: '#9573d5',
  MOOD_REPORT: '#e6ad54',
  ASSESSMENT: '#527fda',
}
export const modalityLabels = { TEXT: '文本分析', VOICE: '语音分析', FUSION: '多模态融合' }
const palette = ['#279c93', '#e8aa4c', '#647cce', '#dc816f', '#9b77cc', '#58a9d0', '#92ad63']

export function emotionColor(label) {
  if (/压力增多/.test(label)) return '#bc9860'
  if (/趋于平稳/.test(label)) return '#61b4a6'
  if (/开心|愉快|期待|积极|喜悦/.test(label)) return '#e7aa42'
  if (/平稳|平静|轻松|放松|舒缓|中性/.test(label)) return '#259e89'
  if (/悲伤|低落|难过|疲惫/.test(label)) return '#5b91d0'
  if (/紧张|焦虑|压力|不安/.test(label)) return '#de8753'
  if (/愤怒|烦躁|生气/.test(label)) return '#d96d7d'
  if (/恐惧|害怕/.test(label)) return '#9b77cc'
  return palette[[...label].reduce((sum, char) => sum + char.codePointAt(0), 0) % palette.length]
}

export function dateRange(period, from, to) {
  if (period !== '自定义') {
    const count = period === '近30天' ? 30 : 7
    return Array.from({ length: count }, (_, i) => dayKey(i - count + 1))
  }
  const first = Date.parse(from)
  const last = Date.parse(to)
  if (!Number.isFinite(first) || !Number.isFinite(last) || first > last || to > dayKey(0)) return []
  const count = Math.round((last - first) / 86400000) + 1
  if (count > 365) return []
  return Array.from({ length: count }, (_, i) =>
    new Date(first + i * 86400000).toISOString().slice(0, 10),
  )
}

export function emotionAnalytics(records, dates) {
  const dateSet = new Set(dates)
  const selected = records.filter((item) => dateSet.has(businessDate(item.recordedAt)))
  const days = dates.map((date) => summarizeEmotionDay(date, selected))
  const totals = (field) => {
    const counts = new Map()
    for (const day of days) {
      for (const [key, count] of Object.entries(day[field]))
        counts.set(key, (counts.get(key) || 0) + count)
    }
    return [...counts].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }
  return {
    days,
    recordCount: days.reduce((sum, day) => sum + day.recordCount, 0),
    observedDays: days.filter((day) => day.recordCount > 0).length,
    distribution: totals('labelCounts'),
    sourceDistribution: totals('sourceCounts'),
  }
}

const tooltip = {
  trigger: 'axis',
  backgroundColor: '#fff',
  borderColor: '#e2ece9',
  textStyle: { color: '#334e52', fontSize: 13 },
  confine: true,
}
const legend = {
  type: 'scroll',
  bottom: 0,
  icon: 'roundRect',
  itemWidth: 12,
  itemHeight: 9,
  textStyle: { fontSize: 12, color: '#657a80' },
}
const grid = { left: 42, right: 21, top: 22, bottom: 58 }
const axis = {
  axisLine: { lineStyle: { color: '#dfeae8' } },
  axisTick: { show: false },
  axisLabel: { color: '#687f83' },
}
const valueAxis = {
  type: 'value',
  minInterval: 1,
  splitLine: { lineStyle: { color: '#eaf0ee', type: 'dashed' } },
  axisLabel: { color: '#687f83' },
}

export function trendOption(analytics) {
  return {
    tooltip,
    legend,
    grid,
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: analytics.days.map((day) => day.date),
      ...axis,
      axisLabel: { ...axis.axisLabel, formatter: (date) => date.slice(5) },
    },
    yAxis: valueAxis,
    series: analytics.distribution.map(({ name }) => ({
      name,
      type: 'line',
      smooth: false,
      connectNulls: false,
      symbol: 'circle',
      symbolSize: 7,
      itemStyle: { color: emotionColor(name), borderColor: '#fff', borderWidth: 1.5 },
      lineStyle: { width: 2.5 },
      emphasis: { focus: 'series' },
      data: analytics.days.map((day) =>
        Object.keys(day.labelCounts).length ? day.labelCounts[name] || 0 : null,
      ),
    })),
  }
}

export function sourcesOption(analytics) {
  return {
    tooltip,
    legend,
    grid,
    xAxis: {
      type: 'category',
      data: analytics.days.map((day) => day.date),
      ...axis,
      axisLabel: { ...axis.axisLabel, formatter: (date) => date.slice(5) },
    },
    yAxis: valueAxis,
    series: Object.entries(emotionSources).map(([key, name]) => ({
      name,
      type: 'bar',
      stack: 'total',
      barMaxWidth: 25,
      itemStyle: { color: sourceColors[key], borderRadius: [3, 3, 0, 0] },
      data: analytics.days.map((day) => (day.recordCount ? day.sourceCounts[key] || 0 : null)),
    })),
  }
}

export function distributionOption(analytics) {
  return {
    tooltip: { ...tooltip, trigger: 'item', formatter: '{b}<br/>{c} 条（{d}%）' },
    legend: { ...legend, bottom: 2 },
    series: [
      {
        name: '情绪分布',
        type: 'pie',
        radius: ['51%', '76%'],
        center: ['50%', '42%'],
        label: { show: false },
        itemStyle: { borderColor: '#fff', borderWidth: 3, borderRadius: 6 },
        data: analytics.distribution.map((item) => ({
          ...item,
          itemStyle: { color: emotionColor(item.name) },
        })),
      },
    ],
  }
}

export function assessmentOption(rows) {
  return {
    tooltip: {
      ...tooltip,
      formatter: (items) => {
        const row = rows[items[0]?.dataIndex]
        return row ? `${businessDate(row.submittedAt)}<br/>得分 ${row.score} / ${row.maxScore}` : ''
      },
    },
    grid: { left: 48, right: 30, top: 32, bottom: 38 },
    xAxis: {
      type: 'category',
      data: rows.map((row) => businessDate(row.submittedAt).slice(5)),
      ...axis,
    },
    yAxis: { ...valueAxis, min: rows[0]?.minScore ?? 0, max: rows[0]?.maxScore ?? 10 },
    series: [
      {
        type: 'line',
        name: '测评得分',
        symbol: 'circle',
        symbolSize: 10,
        itemStyle: { color: sourceColors.ASSESSMENT, borderColor: '#fff', borderWidth: 2 },
        lineStyle: { width: 3 },
        label: { show: true, position: 'top', color: '#426eb5', fontSize: 13 },
        areaStyle: { color: '#e4edfc', opacity: 0.65 },
        data: rows.map((row) => row.score),
      },
    ],
  }
}
