import { afterEach, describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from '@vue/server-renderer'
import { session } from '../data/auth'
import { data } from '../data/store'
import { canOpenSection, canReadRecord, homePath } from '../data/permissions'
import { adminMenu } from '../data/navigation'
import CollectionPage from '../views/pages/CollectionPage.vue'
import EmotionTimeline from '../components/EmotionTimeline.vue'
import AgentPage from '../views/pages/AgentPage.vue'
import AppShell from '../views/AppShell.vue'
import { emotionDays } from '../data/emotions'

afterEach(() => {
  session.user = null
})

describe('工作台权限与详情', () => {
  it('教师只看到自己的咨询记录和文章，并保留 Agent 入口', () => {
    session.user = { name: '张老师', role: 'TEACHER', teacherId: 'tea_001' }
    expect(canOpenSection('agent')).toBe(true)
    expect(canOpenSection('tree')).toBe(false)
    expect(canOpenSection('feedback')).toBe(false)
    expect(
      canReadRecord(
        'bookings',
        data.bookings.find((item) => item.id === 'bkg_001'),
      ),
    ).toBe(true)
    expect(
      canReadRecord(
        'bookings',
        data.bookings.find((item) => item.id === 'bkg_003'),
      ),
    ).toBe(false)
    expect(
      canReadRecord(
        'articles',
        data.articles.find((item) => item.id === 'art_002'),
      ),
    ).toBe(false)
  })

  it('管理员只有五个管理入口，不能进入教师业务', () => {
    session.user = { name: '管理员', role: 'ADMIN' }
    expect(adminMenu.map((item) => item.key)).toEqual([
      'feedback',
      'agent',
      'accounts',
      'teachers',
      'settings',
    ])
    expect(homePath()).toBe('/app/feedback')
    expect(canOpenSection('tree')).toBe(false)
    expect(canOpenSection('emotions')).toBe(false)
    expect(canOpenSection('bookings')).toBe(false)
    expect(
      canReadRecord(
        'bookings',
        data.bookings.find((item) => item.id === 'bkg_003'),
      ),
    ).toBe(false)
    expect(
      canReadRecord(
        'feedback',
        data.feedback.find((item) => item.id === 'fb_001'),
      ),
    ).toBe(true)
  })

  it('管理员版 Agent 只展示管理范围的问题', async () => {
    session.user = { name: '管理员', role: 'ADMIN' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { render: () => null } }],
    })
    await router.push('/')
    await router.isReady()
    const app = createSSRApp({ render: () => h(AgentPage) })
    app.use(router)
    const html = await renderToString(app)
    expect(html).toContain('查看待处理的问题反馈')
    expect(html).toContain('查看学生账号状态')
    expect(html).not.toContain('查看今天待处理的预约')
  })

  it('管理员首页只渲染五个入口', async () => {
    session.user = { name: '管理员', role: 'ADMIN' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/app/:section/:id?', component: AppShell }],
    })
    await router.push('/app/feedback')
    await router.isReady()
    const app = createSSRApp(AppShell)
    app.use(router)
    const html = await renderToString(app)
    expect(html).toContain('问题反馈')
    expect(html).toContain('学生管理')
    expect(html).toContain('教师管理')
    expect(html).not.toContain('学生情绪')
    expect(html).not.toContain('树洞管理')
  })

  it('紧急求助详情能渲染，不会因克隆响应式数据而空白', async () => {
    session.user = { name: '张老师', role: 'TEACHER', teacherId: 'tea_001' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { render: () => null } }],
    })
    await router.push('/')
    await router.isReady()
    const app = createSSRApp({
      render: () => h(CollectionPage, { section: 'emergency', id: 'emg_001' }),
    })
    app.use(router)
    const html = await renderToString(app)
    expect(html).toContain('求助信息')
    expect(html).toContain('emg_001')
  })

  it('多来源情绪时间轴能渲染可比较记录与每日数量', async () => {
    const entry = emotionDays.stu_001.find((item) => item.offset === -3)
    const app = createSSRApp({
      render: () =>
        h(EmotionTimeline, {
          days: [
            { key: '2026-12-12', entry: null },
            { key: '2026-12-13', entry },
          ],
          selectedDay: '2026-12-13',
        }),
    })
    const html = await renderToString(app)
    expect(html).toContain('AI 对话')
    expect(html).toContain('测评')
    expect(html).toContain('每日来源数量')
  })
})
