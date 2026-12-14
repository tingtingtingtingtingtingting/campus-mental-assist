<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { menu } from '../data/fixtures'
import { session, signOut } from '../data/auth'
import DashboardPage from './pages/DashboardPage.vue'
import EmotionPage from './pages/EmotionPage.vue'
import SchedulePage from './pages/SchedulePage.vue'
import ArticlePage from './pages/ArticlePage.vue'
import CollectionPage from './pages/CollectionPage.vue'
import AgentPage from './pages/AgentPage.vue'
import SettingsPage from './pages/SettingsPage.vue'
const route = useRoute(),
  router = useRouter()
const section = computed(() => route.params.section || 'dashboard')
const visibleMenu = computed(() => menu.filter((x) => !x.admin || session.user?.role === 'ADMIN'))
const activeMenu = computed(() => visibleMenu.value.find((x) => x.key === section.value) || menu[0])
const page = computed(
  () =>
    ({
      dashboard: DashboardPage,
      emotions: EmotionPage,
      schedule: SchedulePage,
      articles: ArticlePage,
      agent: AgentPage,
      settings: SettingsPage,
    })[section.value] || CollectionPage,
)
function logout() {
  signOut()
  router.replace('/login')
}
</script>
<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="side-brand">
        <div class="brand-mark">晴</div>
        <div><strong>晴语小筑</strong><small>心理辅助工作台</small></div>
      </div>
      <div class="side-label">工作空间</div>
      <nav>
        <RouterLink
          v-for="item in visibleMenu"
          :key="item.key"
          :to="`/app/${item.key}`"
          :class="[
            'nav-item',
            {
              active: section === item.key || (section === 'reports' && item.key === 'tree'),
            },
          ]"
          ><span class="nav-icon">{{ item.icon }}</span
          ><span>{{ item.label }}</span
          ><span v-if="item.key === 'emergency'" class="nav-count">2</span></RouterLink
        >
      </nav>
      <div class="sidebar-foot">
        <div class="side-label">账户</div>
        <button class="exit-link" @click="logout">↪　退出登录</button>
      </div>
    </aside>
    <main class="main-area">
      <header class="topbar">
        <div class="breadcrumb">工作空间 <span>/</span> {{ activeMenu.label }}</div>
        <div class="top-actions">
          <span class="today">{{
            new Date().toLocaleDateString('zh-CN', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })
          }}</span><RouterLink class="icon-button" to="/app/notifications" title="通知中心"
            >♧<i></i></RouterLink
          ><RouterLink class="avatar-button" to="/app/settings"
            ><span>{{ session.user?.name?.slice(0, 1) }}</span
            ><b>{{ session.user?.name }}</b
            >⌄</RouterLink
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
