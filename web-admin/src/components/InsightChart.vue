<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import './InsightChart.css'

const props = defineProps({
  option: { type: Object, required: true },
  label: { type: String, required: true },
  empty: { type: Boolean, default: false },
  emptyText: { type: String, default: '当前范围内暂无记录' },
})
const emit = defineEmits(['select'])
const container = ref(null)
let chart
let observer
let disposed = false
const failed = ref(false)

function render() {
  if (!chart) return
  chart.setOption(
    {
      textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 12, color: '#5c6e73' },
      aria: { enabled: true },
      animationDuration: 350,
      ...props.option,
    },
    { notMerge: true },
  )
}

function resize() {
  chart?.resize()
}

onMounted(async () => {
  try {
    const { init } = await import('./insightChartEngine')
    if (disposed || !container.value) return
    chart = init(container.value)
  } catch {
    failed.value = true
    return
  }
  chart.on('click', (params) => emit('select', params))
  render()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(resize)
    observer.observe(container.value)
  } else {
    window.addEventListener('resize', resize)
  }
})

watch(() => props.option, render, { deep: true })
onBeforeUnmount(() => {
  disposed = true
  observer?.disconnect()
  window.removeEventListener('resize', resize)
  chart?.dispose()
})
</script>

<template>
  <div class="insight-chart">
    <div
      ref="container"
      class="insight-chart__canvas"
      :aria-label="label"
      role="img"
      :class="{ 'is-empty': empty }"
    ></div>
    <div v-if="empty || failed" class="insight-chart__empty">
      <span class="insight-chart__empty-icon">◌</span>
      <p>{{ failed ? '图表加载失败，请刷新页面' : emptyText }}</p>
    </div>
  </div>
</template>
