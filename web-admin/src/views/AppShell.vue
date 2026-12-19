<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { teacherMenu, adminMenu } from '../data/navigation'
import { data } from '../data/store'
import { session, signOut } from '../data/auth'
import { consultationSections, homePath, isAdmin, canReadRecord } from '../data/permissions'
import BaseIcon from '../components/BaseIcon.vue'
import DashboardPage from './pages/DashboardPage.vue'
import EmotionPage from './pages/EmotionPage.vue'
import SchedulePage from './pages/SchedulePage.vue'
import ArticlePage from './pages/ArticlePage.vue'
import CollectionPage from './pages/CollectionPage.vue'
import ConsultationPage from './pages/ConsultationPage.vue'
import AdminSectionPage from './pages/AdminSectionPage.vue'
import AgentPage from './pages/AgentPage.vue'
import SettingsPage from './pages/SettingsPage.vue'
import TreePage from './pages/TreePage.vue'
import AssessmentAdminPage from './pages/AssessmentAdminPage.vue'
import './AppShell.css'

const route = useRoute()
const router = useRouter()
const section = computed(() => route.params.section || 'dashboard')
const visibleMenu = computed(() => (isAdmin() ? adminMenu : teacherMenu))
const groups = computed(() => [...new Set(visibleMenu.value.map((item) => item.group))])
const activeKey = computed(() =>
  consultationSections.includes(section.value) ? 'bookings' : section.value,
)
const activeMenu = computed(
  () => visibleMenu.value.find((item) => item.key === activeKey.value) || visibleMenu.value[0],
)
const emergencyCount = computed(
  () =>
    data.emergency.filter(
      (item) => item.status === 'WAITING_ACK' && canReadRecord('emergency', item),
    ).length,
)
const unreadCount = computed(
  () =>
    data.notifications.filter(
      (item) => item.status === '未读' && canReadRecord('notifications', item),
    ).length,
)
const page = computed(() => {
  if (consultationSections.includes(section.value)) return ConsultationPage
  if (['feedback', 'accounts', 'teachers'].includes(section.value)) return AdminSectionPage
  return (
    {
      dashboard: DashboardPage,
      emotions: EmotionPage,
      schedule: SchedulePage,
      articles: ArticlePage,
      agent: AgentPage,
      settings: SettingsPage,
      tree: TreePage,
      assessments: AssessmentAdminPage,
    }[section.value] || CollectionPage
  )
})

async function logout() {
  try {
    await signOut()
  } catch {
    // The local session was cleared by signOut.
  } finally {
    router.replace('/login')
  }
}
</script>

<template>
  <div :class="['app-shell', { 'admin-shell': isAdmin() }]">
    <aside class="sidebar">
      <RouterLink class="side-brand" :to="homePath()">
        <span class="brand-mark">晴</span>
        <span
          ><strong>晴语小筑</strong
          ><small>{{ isAdmin() ? '校园服务管理台' : '心理辅助工作台' }}</small></span
        >
      </RouterLink>

      <div v-if="isAdmin()" class="admin-side-note">
        <strong>管理空间</strong><span>反馈、账号、内容与测评</span>
      </div>

      <div class="sidebar-navigation">
        <section v-for="group in groups" :key="group" class="nav-group">
          <h2>{{ group }}</h2>
          <nav :aria-label="group">
            <RouterLink
              v-for="item in visibleMenu.filter((entry) => entry.group === group)"
              :key="item.key"
              :to="`/app/${item.key}`"
              :class="['nav-item', { active: activeKey === item.key }]"
              :aria-current="activeKey === item.key ? 'page' : undefined"
              :title="item.label"
            >
              <span class="nav-icon"><BaseIcon :name="item.icon" /></span>
              <span class="nav-label">{{ item.label }}</span>
              <span v-if="item.key === 'emergency' && emergencyCount" class="nav-count urgent">{{
                emergencyCount
              }}</span>
              <span v-else-if="item.key === 'notifications' && unreadCount" class="nav-count">{{
                unreadCount
              }}</span>
            </RouterLink>
          </nav>
        </section>
      </div>

      <div class="sidebar-foot">
        <div class="sidebar-profile">
          <span class="profile-avatar">{{ session.user?.name?.slice(0, 1) }}</span>
          <span class="profile-copy"
            ><strong>{{ session.user?.name }}</strong
            ><small>{{ isAdmin() ? '系统管理员' : '心理教师' }}</small></span
          >
        </div>
        <button class="exit-link" @click="logout">
          <BaseIcon name="logout" :size="18" />退出登录
        </button>
      </div>
    </aside>

    <main class="main-area">
      <header class="topbar">
        <div class="breadcrumb">
          <span>工作空间</span><span class="breadcrumb-slash">/</span
          ><strong>{{ activeMenu.label }}</strong>
        </div>
        <div class="top-actions">
          <span class="today">{{
            new Date().toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })
          }}</span>
          <RouterLink
            v-if="!isAdmin()"
            class="top-icon-link"
            to="/app/notifications"
            title="通知中心"
            aria-label="通知中心"
            ><BaseIcon name="bell" :size="20" /><i v-if="unreadCount"></i
          ></RouterLink>
          <RouterLink class="top-profile" to="/app/settings"
            ><span>{{ session.user?.name?.slice(0, 1) }}</span
            >{{ session.user?.name }}</RouterLink
          >
        </div>
      </header>
      <div class="content">
        <component
          :is="page"
          :key="`${section}-${route.params.id || ''}`"
          :section="section"
          :id="route.params.id"
        />
      </div>
    </main>
  </div>
</template>
