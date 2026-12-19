import { createRouter, createWebHistory } from 'vue-router'
import { ensureSession, session } from '../data/auth'
import { canOpenSection, homePath } from '../data/permissions'

const pages = [
  'dashboard',
  'emotions',
  'schedule',
  'bookings',
  'students',
  'emergency',
  'notifications',
  'articles',
  'followups',
  'agent',
  'feedback',
  'settings',
  'accounts',
  'teachers',
  'tree',
  'assessments',
]
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: () => homePath() },
    { path: '/login', component: () => import('../views/LoginView.vue') },
    { path: '/app/:section/:id?', component: () => import('../views/AppShell.vue') },
    { path: '/:pathMatch(.*)*', redirect: () => homePath() },
  ],
})
router.beforeEach(async (to) => {
  if (to.path === '/login') return (await ensureSession()) ? homePath() : true
  if (!session.user || !(await ensureSession()))
    return { path: '/login', query: { redirect: to.fullPath } }
  const section = to.params.section
  if (section && !pages.includes(section)) return homePath()
  if (!canOpenSection(section)) return homePath()
  return true
})
export default router
