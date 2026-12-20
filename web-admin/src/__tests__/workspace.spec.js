import { afterEach, describe, expect, it, vi } from 'vitest'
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
import { applyBooking } from '../data/consultations'
import {
  createVersionDraft,
  publishVersion,
  saveScale,
  setScaleAvailability,
} from '../data/assessmentAdmin'

afterEach(() => {
  session.user = null
})

describe('工作台权限与详情', () => {
  it('教师只看到自己的咨询记录和文章，并保留 Agent 入口', () => {
    session.user = { name: '张老师', role: 'TEACHER', teacherId: 'tea_001' }
    expect(canOpenSection('agent')).toBe(true)
    expect(canOpenSection('tree')).toBe(false)
    expect(canOpenSection('assessments')).toBe(false)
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

  it('管理员有七个管理入口，不能进入教师业务', () => {
    session.user = { name: '管理员', role: 'ADMIN' }
    expect(adminMenu.map((item) => item.key)).toEqual([
      'feedback',
      'agent',
      'accounts',
      'teachers',
      'tree',
      'assessments',
      'settings',
    ])
    expect(homePath()).toBe('/app/feedback')
    expect(canOpenSection('tree')).toBe(true)
    expect(canOpenSection('assessments')).toBe(true)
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

  it('管理员首页渲染七个管理入口', async () => {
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
    expect(html).toContain('树洞管理')
    expect(html).toContain('测评管理')
  })

  it('新版测评管理和教师情绪分析页面可渲染', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/app/:section/:id?', component: AppShell }],
    })
    session.user = { name: '管理员', role: 'ADMIN' }
    await router.push('/app/assessments')
    await router.isReady()
    const admin = createSSRApp(AppShell)
    admin.use(router)
    expect(await renderToString(admin)).toContain('心理测评管理')
    session.user = {
      name: '张老师',
      role: 'TEACHER',
      teacherId: 'tea_001',
      hasTeacherProfile: true,
      accessToken: 'test-token',
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        let payload = { items: [], total: 0 }
        if (String(url).endsWith('/emotion-profile')) {
          payload = {
            studentId: 'stu_001',
            name: '测试学生',
            studentNumber: '20230001',
            college: '计算机学院',
            grade: '2023级',
            sourceCounts: {},
            observedDays: 0,
            recordCount: 0,
            archiveAccessible: true,
          }
        } else if (String(url).includes('/emotion-calendar?')) {
          payload = { days: [] }
        }
        return new Response(JSON.stringify({ code: 'OK', data: payload }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }),
    )
    await router.push('/app/emotions/stu_001')
    const teacher = createSSRApp(AppShell)
    teacher.use(router)
    const html = await renderToString(teacher)
    expect(html).toContain('情绪变化趋势')
    expect(html).toContain('心理测评趋势')
    expect(html).toContain('AI 情绪分析')
    expect(html).not.toContain('多模态分析')
    vi.unstubAllGlobals()
  })

  it('量表版本发布、下架、重新上架及权限校验', () => {
    vi.stubGlobal('localStorage', { setItem: vi.fn() })
    const original = JSON.parse(
      JSON.stringify({
        scales: data.scales,
        scaleVersions: data.scaleVersions,
        assessmentAudit: data.assessmentAudit,
      }),
    )
    session.user = { name: '管理员', role: 'ADMIN' }
    try {
      const scale = saveScale({ code: 'TEST-001', title: '流程测试', category: '其他' })
      const draft = createVersionDraft(scale.id)
      expect(() => publishVersion(draft)).toThrow()
      draft.questions = [
        {
          id: 'q',
          text: '示例题目',
          options: [
            { id: '1', label: 'A', score: 0 },
            { id: '2', label: 'B', score: 1 },
          ],
        },
      ]
      draft.scoringRule.bands = [
        {
          resultCode: 'BAND',
          maxScore: 1,
          resultLabel: '完成',
          interpretation: '示例解释',
          suggestion: '',
        },
      ]
      const published = publishVersion(draft)
      expect(published.status).toBe('PUBLISHED')
      expect(scale.currentVersionId).toBe(published.id)
      setScaleAvailability(scale.id, false)
      expect(scale.status).toBe('OFFLINE')
      setScaleAvailability(scale.id, true)
      expect(scale.status).toBe('PUBLISHED')
      session.user = { name: '张老师', role: 'TEACHER' }
      expect(() => createVersionDraft(scale.id)).toThrow()
    } finally {
      Object.assign(data, original)
      vi.unstubAllGlobals()
    }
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
    expect(html).not.toContain('近期很希望有人和我谈谈')
    expect(
      canReadRecord(
        'emergency',
        data.emergency.find((item) => item.id === 'emg_002'),
      ),
    ).toBe(false)
  })

  it('教师确认预约时同步占用状态，终态不能再次确认', () => {
    vi.stubGlobal('localStorage', { setItem: vi.fn() })
    session.user = { name: '张老师', role: 'TEACHER', teacherId: 'tea_001' }
    const booking = data.bookings.find((item) => item.id === 'bkg_001')
    const slot = data.schedule.find((item) => item.id === booking.slotId)
    const originalBooking = JSON.parse(JSON.stringify(booking))
    const originalSlot = JSON.parse(JSON.stringify(slot))
    try {
      applyBooking(booking, 'CONFIRMED', { reason: '', followUp: false })
      expect(booking.status).toBe('CONFIRMED')
      expect(slot.status).toBe('BOOKED')
      applyBooking(booking, 'CANCELLED', { reason: '学生申请取消' })
      expect(slot.status).toBe('OPEN')
      expect(() => applyBooking(booking, 'CONFIRMED', { reason: '' })).toThrow()
    } finally {
      Object.assign(booking, originalBooking)
      Object.assign(slot, originalSlot)
      vi.unstubAllGlobals()
    }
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
