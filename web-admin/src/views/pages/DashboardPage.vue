<script setup>
import './DashboardPage.css'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { session } from '../../data/auth'
import BaseIcon from '../../components/BaseIcon.vue'
import { isAdmin } from '../../data/permissions'
import { dateKey, statusLabel } from '../../data/business'
import { all, displaySlot, schoolDateTime } from '../../data/consultationApi'
import { apiRequest } from '../../data/auth'
import { timeText } from '../../data/supportApi'
const router = useRouter()
const visibleSlots = ref([])
const pendingBookings = ref(0)
const todayFollowups = ref(0)
const recentEmotions = ref(0)
const withoutEmotions = ref(0)
const emergencyCount = ref(0)
const emergencyRows = ref([])
const loadError = ref('')
onMounted(async () => {
  if (isAdmin()) return
  try {
    const today = dateKey()
    const [slots, dashboard, overview, emergencies] = await Promise.all([
      all('/staff/slots', { from: today, to: dateKey(7) }),
      apiRequest('/staff/dashboard?from=' + today + '&to=' + today),
      apiRequest('/staff/student-emotion-overview'),
      apiRequest('/staff/emergency-requests?pageSize=20'),
    ])
    visibleSlots.value = slots
    pendingBookings.value = dashboard.counts.pendingBookings
    todayFollowups.value = dashboard.counts.dueFollowups
    recentEmotions.value = overview.withRecentRecords
    withoutEmotions.value = overview.withoutRecentRecords
    emergencyCount.value = dashboard.counts.waitingEmergency + dashboard.counts.ownEmergency
    emergencyRows.value = emergencies.items.filter((item) => item.status !== 'CLOSED')
  } catch (error) {
    loadError.value = error.message
  }
})
const greeting = computed(() => {
  const hour = new Date().getHours()
  return hour < 11 ? '早上好' : hour < 18 ? '下午好' : '晚上好'
})
const cards = computed(() => [
  {
    label: '待确认预约',
    value: pendingBookings.value,
    to: 'bookings',
    filter: 'PENDING',
    icon: 'calendar',
    tone: 'teal',
  },
  {
    label: '紧急求助',
    value: emergencyCount.value,
    to: 'emergency',
    filter: 'WAITING_ACK',
    icon: 'heart',
    tone: 'red',
  },
  {
    label: '今日随访',
    value: todayFollowups.value,
    to: 'followups',
    filter: 'PENDING',
    icon: 'activity',
    tone: 'amber',
  },
  {
    label: '近期有情绪记录',
    value: recentEmotions.value,
    to: 'emotions',
    icon: 'activity',
    tone: 'blue',
  },
])
function open(card) {
  router.push({ path: `/app/${card.to}`, query: card.filter ? { status: card.filter } : {} })
}
</script>
<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">今日工作概览</div>
      <h1>{{ greeting }}，{{ session.user?.name }}</h1>
      <p>从最需要回应的事项开始。</p>
    </div>
  </div>
  <div class="welcome-card">
    <div>
      <div class="eyebrow light">工作台</div>
      <h2>让每一份关注都有回应</h2>
      <p>咨询安排、学生情绪与求助进展汇集于此。</p>
    </div>
    <button @click="router.push('/app/emergency')">处理紧急求助 ↗</button>
  </div>
  <p v-if="loadError" class="form-error">{{ loadError }}</p>
  <div class="metric-grid">
    <button v-for="card in cards" :key="card.label" class="metric-card" @click="open(card)">
      <span :class="['metric-icon', card.tone]"><BaseIcon :name="card.icon" :size="20" /></span
      ><span class="metric-label">{{ card.label }}</span
      ><strong>{{ card.value }}</strong
      ><small>查看详情 →</small>
    </button>
  </div>
  <div class="dashboard-grid">
    <section class="panel">
      <div class="panel-head">
        <div>
          <h3>近期安排</h3>
          <p>咨询与随访</p>
        </div>
        <RouterLink class="text-button" to="/app/schedule">查看日程 →</RouterLink>
      </div>
      <div class="timeline">
        <div v-for="item in visibleSlots.slice(0, 4)" :key="item.id" class="timeline-item">
          <time>{{ schoolDateTime(item.startAt).slice(11, 16) }}</time>
          <div class="timeline-dot"></div>
          <div>
            <strong>{{ item.location }}</strong>
            <p>{{ displaySlot(item) }}</p>
          </div>
          <span class="badge green">{{ statusLabel(item.status, 'schedule') }}</span>
        </div>
      </div>
    </section>
    <section class="panel urgent-panel">
      <div class="panel-head">
        <div>
          <h3>优先处理</h3>
          <p>优先回应学生主动发起的求助</p>
        </div>
        <RouterLink class="text-button" to="/app/emergency">全部工单 →</RouterLink>
      </div>
      <div
        v-for="item in emergencyRows.slice(0, 2)"
        :key="item.id"
        class="urgent-item"
        @click="router.push(`/app/emergency/${item.id}`)"
      >
        <div class="urgent-title">
          <span class="urgent-symbol">!</span
          ><strong>{{ item.isHandler ? item.student.name : '待处理工单' }} · 主动求助</strong
          ><span class="badge orange">{{ statusLabel(item.status, 'emergency') }}</span>
        </div>
        <p>{{ timeText(item.createdAt) }}</p>
      </div>
      <p v-if="!emergencyRows.length" class="muted">暂无待处理求助</p>
      <div class="mini-divider"></div>
      <RouterLink class="attention-item" to="/app/emotions"
        ><span>◈</span>
        <div>
          <strong>学生情绪</strong
          ><small
            >近期有记录
            {{ recentEmotions }}
            人 · 暂无记录
            {{ withoutEmotions }}
            人</small
          >
        </div>
        <span>→</span></RouterLink
      >
    </section>
  </div>
</template>
