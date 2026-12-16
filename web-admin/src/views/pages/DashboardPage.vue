<script setup>
import './DashboardPage.css'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { data } from '../../data/store'
import { canReadRecord } from '../../data/permissions'
import { session, canAccessStudent } from '../../data/auth'
import BaseIcon from '../../components/BaseIcon.vue'
import { isAdmin } from '../../data/permissions'
const router = useRouter()
const visibleSlots = computed(() =>
  isAdmin()
    ? data.schedule
    : data.schedule.filter((item) => item.teacherId === session.user?.teacherId),
)
const greeting = computed(() => {
  const hour = new Date().getHours()
  return hour < 11 ? '早上好' : hour < 18 ? '下午好' : '晚上好'
})
const cards = computed(() => [
  {
    label: '待确认预约',
    value: data.bookings.filter((x) => canReadRecord('bookings', x) && x.status === '待确认')
      .length,
    to: 'bookings',
    filter: '待确认',
    icon: 'calendar',
    tone: 'teal',
  },
  {
    label: '紧急求助',
    value: data.emergency.filter((x) => x.status === '待接收').length,
    to: 'emergency',
    filter: '待接收',
    icon: 'heart',
    tone: 'red',
  },
  {
    label: '今日随访',
    value: data.followups.filter((x) => canReadRecord('followups', x) && x.date === '今天').length,
    to: 'followups',
    filter: '待进行',
    icon: 'activity',
    tone: 'amber',
  },
  {
    label: '近期有情绪记录',
    value: data.emotions.filter((x) => canAccessStudent() && x.days > 0).length,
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
          <h3>今日安排</h3>
          <p>咨询与随访</p>
        </div>
        <RouterLink class="text-button" to="/app/schedule">查看日程 →</RouterLink>
      </div>
      <div class="timeline">
        <div v-for="item in visibleSlots.slice(0, 4)" :key="item.id" class="timeline-item">
          <time>{{ item.time.slice(0, 5) }}</time>
          <div class="timeline-dot"></div>
          <div>
            <strong>{{ item.mode }} · {{ item.date }}</strong>
            <p>{{ item.used }} / {{ item.capacity }} 已预约</p>
          </div>
          <span class="badge green">{{ item.status }}</span>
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
        v-for="item in data.emergency.slice(0, 2)"
        :key="item.id"
        class="urgent-item"
        @click="router.push(`/app/emergency/${item.id}`)"
      >
        <div class="urgent-title">
          <span class="urgent-symbol">!</span><strong>{{ item.student }} · 主动求助</strong
          ><span class="badge orange">{{ item.status }}</span>
        </div>
        <p>{{ item.created }} · 等待 {{ item.waiting }}</p>
        <small>接单人：{{ item.handler }}</small>
      </div>
      <div class="mini-divider"></div>
      <RouterLink class="attention-item" to="/app/emotions"
        ><span>◈</span>
        <div>
          <strong>学生情绪</strong
          ><small
            >近期有记录
            {{ data.emotions.filter((x) => canAccessStudent() && x.days > 0).length }}
            人 · 暂无记录
            {{ data.emotions.filter((x) => canAccessStudent() && x.days === 0).length }}
            人</small
          >
        </div>
        <span>→</span></RouterLink
      >
    </section>
  </div>
</template>
