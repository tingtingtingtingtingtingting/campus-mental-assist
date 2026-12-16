<script setup>
import { computed } from 'vue'
import './EmotionTimeline.css'

const props = defineProps({ days: { type: Array, required: true }, selectedDay: String })
const emit = defineEmits(['select-day'])

const sourceStyles = {
  'AI 对话': { color: '#168f92', shape: 'circle' },
  树洞: { color: '#8b72c9', shape: 'diamond' },
  主动填报: { color: '#e6a64b', shape: 'circle' },
  测评: { color: '#5684d6', shape: 'diamond' },
}
const sources = Object.keys(sourceStyles)
const chartWidth = computed(() => Math.max(790, 92 + (props.days.length - 1) * 33))
const chartEnd = computed(() => chartWidth.value - 44)
const xAt = (index) => 64 + (index * (chartEnd.value - 64)) / Math.max(1, props.days.length - 1)
const yAt = (value) => 224 - (value - 1) * 38
const records = computed(() =>
  props.days.flatMap((day, index) =>
    (day.entry?.records || []).map((record, recordIndex) => {
      const intensity = /^([1-5])\/5$/.exec(record.intensity || '')
      return {
        ...record,
        key: `${day.key}-${recordIndex}`,
        day: day.key,
        x: xAt(index) + (recordIndex - (day.entry.records.length - 1) / 2) * 10,
        y: intensity ? yAt(Number(intensity[1])) : null,
        style: sourceStyles[record.source] || sourceStyles['AI 对话'],
      }
    }),
  ),
)
const maximumCount = computed(() =>
  Math.max(1, ...props.days.map((day) => day.entry?.records.length || 0)),
)
const bars = computed(() =>
  props.days.flatMap((day, index) => {
    let bottom = 324
    return sources
      .map((source) => {
        const count = day.entry?.records.filter((record) => record.source === source).length || 0
        const height = (count * 45) / maximumCount.value
        bottom -= height
        return {
          key: `${day.key}-${source}`,
          day: day.key,
          x: xAt(index) - 7,
          y: bottom,
          height,
          color: sourceStyles[source].color,
          count,
        }
      })
      .filter((bar) => bar.count)
  }),
)
const tickStep = computed(() => (props.days.length > 20 ? 5 : props.days.length > 10 ? 3 : 1))
</script>

<template>
  <div class="timeline-legend" aria-label="来源图例">
    <span v-for="source in sources" :key="source"
      ><i :style="{ background: sourceStyles[source].color }"></i>{{ source }}</span
    >
  </div>
  <div class="timeline-scroll">
    <svg
      :viewBox="`0 0 ${chartWidth} 370`"
      :style="{ minWidth: `${chartWidth}px` }"
      role="img"
      aria-label="学生情绪记录散点图与每日来源数量图"
    >
      <defs>
        <linearGradient id="timelineArea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#eef8f6" />
          <stop offset="1" stop-color="#fff" />
        </linearGradient>
      </defs>
      <rect x="45" y="41" :width="chartEnd - 34" height="201" rx="15" fill="url(#timelineArea)" />
      <g v-for="level in [1, 2, 3, 4, 5]" :key="level">
        <line
          x1="52"
          :x2="chartEnd"
          :y1="yAt(level)"
          :y2="yAt(level)"
          stroke="#e1eceb"
          stroke-dasharray="4 6"
        />
        <text x="28" :y="yAt(level) + 4" text-anchor="middle" class="axis-text">{{ level }}</text>
      </g>
      <text x="52" y="26" class="section-label">记录强度</text>
      <text x="52" y="270" class="section-label">每日来源数量</text>
      <line x1="52" :x2="chartEnd" y1="324" y2="324" stroke="#dce8e7" />
      <g
        v-for="(day, index) in days"
        :key="day.key"
        class="day-column"
        @click="emit('select-day', day.key)"
      >
        <rect :x="xAt(index) - 15" y="39" width="30" height="290" fill="transparent" />
        <line
          v-if="day.key === selectedDay"
          :x1="xAt(index)"
          :x2="xAt(index)"
          y1="42"
          y2="324"
          stroke="#8ccac0"
          stroke-dasharray="3 5"
        />
        <text
          v-if="index % tickStep === 0 || index === days.length - 1"
          :x="xAt(index)"
          y="350"
          text-anchor="middle"
          class="axis-text"
        >
          {{ day.key.slice(5) }}
        </text>
      </g>
      <g v-for="bar in bars" :key="bar.key" class="chart-mark" @click="emit('select-day', bar.day)">
        <rect
          :x="bar.x"
          :y="bar.y"
          width="14"
          :height="bar.height"
          rx="3"
          :fill="bar.color"
          opacity=".9"
        />
        <title>{{ bar.day }} · {{ bar.key.split('-').at(-1) }} {{ bar.count }} 条</title>
      </g>
      <g
        v-for="record in records.filter((item) => item.y !== null)"
        :key="record.key"
        class="chart-mark"
        @click="emit('select-day', record.day)"
      >
        <circle
          v-if="record.style.shape === 'circle'"
          :cx="record.x"
          :cy="record.y"
          r="7"
          :fill="record.style.color"
          stroke="#fff"
          stroke-width="2.5"
        />
        <rect
          v-else
          :x="record.x - 6"
          :y="record.y - 6"
          width="12"
          height="12"
          rx="2"
          :fill="record.style.color"
          stroke="#fff"
          stroke-width="2"
          :transform="`rotate(45 ${record.x} ${record.y})`"
        />
        <title>
          {{ record.day }} {{ record.time }} · {{ record.source }} · {{ record.label }} · 强度
          {{ record.intensity }}
        </title>
      </g>
    </svg>
  </div>
  <div class="timeline-footnote">
    点击图中的日期、记录点或来源柱，可查看当天明细。无记录日期保持空白。
  </div>
</template>
