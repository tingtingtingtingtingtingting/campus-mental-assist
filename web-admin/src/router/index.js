import { createRouter, createWebHistory } from 'vue-router'
import { session } from '../data/auth'

const pages = [
  'dashboard',
  'emotions',
  'schedule',
  'bookings',
  'students',
  'emergency',
  'notifications',
  'articles',
  'tree',
  'reports',
  'followups',
  'agent',
  'feedback',
  'settings',
  'accounts',
  'teachers',
]
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/app/dashboard' },
    { path: '/login', component: () => import('../views/LoginView.vue') },
    { path: '/app/:section/:id?', component: () => import('../views/AppShell.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/app/dashboard' },
  ],
})
router.beforeEach((to) => {
  if (to.path === '/login') return session.user ? '/app/dashboard' : true
  if (!session.user) return { path: '/login', query: { redirect: to.fullPath } }
  const section = to.params.section
  if (section && !pages.includes(section)) return '/app/dashboard'
  if (session.user.role !== 'ADMIN' && ['accounts', 'teachers'].includes(section))
    return '/app/dashboard'
  return true
})
export default router
