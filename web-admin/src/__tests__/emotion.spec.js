import { describe, expect, it } from 'vitest'
import { canAccessStudent, session } from '../data/auth'
import { emotionDays, emotionStudents } from '../data/emotions'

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
})
