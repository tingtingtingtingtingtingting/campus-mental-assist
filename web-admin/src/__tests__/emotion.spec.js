import { describe, expect, it, vi } from 'vitest'
import { canAccessStudent, session } from '../data/auth'
import { assessments, emotionDays, emotionRecords, emotionStudents } from '../data/emotions'
import {
  buildAnalysisSnapshot,
  createStatisticsReport,
  requestEmotionAnalysis,
} from '../data/emotionAnalysis'
import { dateRange, emotionAnalytics } from '../data/emotionAnalytics'
import {
  assessmentEmotionRecord,
  businessDate,
  comparableAssessments,
  summarizeEmotionDay,
} from '../data/assessmentContract'

describe('学生情绪访问与记录', () => {
  it('心理教师可以查看所有学生，不依赖预约关系', () => {
    session.user = { role: 'TEACHER', hasTeacherProfile: true }
    expect(emotionStudents.every(() => canAccessStudent())).toBe(true)
    session.user = { role: 'ADMIN', hasTeacherProfile: false }
    expect(canAccessStudent()).toBe(false)
    session.user = null
  })

  it('无记录日期与平稳记录区分', () => {
    expect(emotionDays.stu_001.find((item) => item.offset === -5).level).toBe(2)
    expect(emotionDays.stu_001.find((item) => item.offset === -4)).toBeUndefined()
    expect(emotionStudents.find((item) => item.id === 'stu_005').days).toBe(0)
  })

  it('测评事件使用实际结果 ID，不制造情绪强度或重复计数', () => {
    const assessment = assessments[0]
    const event = emotionRecords.find((item) => item.sourceRecordId === assessment.id)
    expect(event).toEqual(assessmentEmotionRecord(assessment))
    const summary = summarizeEmotionDay(businessDate(event.recordedAt), [event, event])
    expect(summary.recordCount).toBe(1)
    expect(summary.sourceCounts).toEqual({ ASSESSMENT: 1 })
    expect(summary.labelCounts).toEqual({})
    expect(summary.level).toBeNull()
    expect(summarizeEmotionDay('2000-01-01', [event]).recordCount).toBe(0)
  })

  it('测评趋势仅比较同一学生的同量表版本', () => {
    const current = assessments[0]
    expect(current.maxScore).toBe(21)
    const previous = comparableAssessments(
      [
        ...assessments,
        { ...current, id: 'another_version', scaleVersionId: 'different' },
        { ...current, id: 'another_student', studentId: 'stu_other' },
      ],
      current,
    )
    expect(previous.map((item) => item.id)).toEqual(['assessment_003', 'assessment_001'])
  })

  it('AI 分析快照与筛选图表一致，仅包含统计数据', () => {
    const records = emotionRecords.filter(
      (item) => item.studentId === 'stu_001' && item.source === 'AI_CHAT',
    )
    const analytics = emotionAnalytics(records, dateRange('近30天'))
    const snapshot = buildAnalysisSnapshot(analytics, [], ['AI_CHAT'])
    expect(snapshot.recordCount).toBe(analytics.recordCount)
    expect(snapshot.days).toHaveLength(30)
    expect(snapshot.selectedSources).toEqual(['AI_CHAT'])
    expect(snapshot.measurements).toEqual([])
    expect(JSON.stringify(snapshot)).not.toContain('studentId')
    expect(JSON.stringify(snapshot)).not.toContain('summary')
    const report = createStatisticsReport(snapshot)
    expect(report.overview).toContain(`${analytics.recordCount} 条`)
    expect(report.assessment[0]).toContain('未发现心理测评记录')
  })

  it('模型配置缺失时展示统计摘要，模型请求失败时保留错误提示', async () => {
    const records = emotionRecords.filter(
      (item) => item.studentId === 'stu_001' && item.source === 'AI_CHAT',
    )
    const snapshot = buildAnalysisSnapshot(
      emotionAnalytics(records, dateRange('近30天')),
      [],
      ['AI_CHAT'],
    )
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 'MODEL_NOT_CONFIGURED' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: '模型服务超时' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    try {
      const result = await requestEmotionAnalysis(snapshot)
      expect(result.mode).toBe('statistics')
      expect(result.report.overview).toContain(`${snapshot.recordCount} 条`)
      await expect(requestEmotionAnalysis(snapshot)).rejects.toThrow('模型服务超时')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
