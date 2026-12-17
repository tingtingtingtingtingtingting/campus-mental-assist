<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { data } from '../../data/store'
import { session } from '../../data/auth'
import { canReadRecord, isAdmin } from '../../data/permissions'
import BaseIcon from '../../components/BaseIcon.vue'
import './AgentPage.css'

const router = useRouter()
const question = ref('')
const answer = ref(null)
const prompts = computed(() =>
  isAdmin()
    ? [
        '查看待处理的问题反馈',
        '查看学生账号状态',
        '查看教师账号状态',
        '查看树洞举报',
        '查看已发布量表',
      ]
    : ['查看今天待处理的预约', '查询开放的咨询时段', '查看待接收求助', '学生最近的情绪变化'],
)

function adminAnswer(text) {
  if (/量表|测评/.test(text))
    return {
      target: 'assessments',
      message: `当前共有 ${data.scales.length} 个量表，其中 ${data.scales.filter((item) => item.status === 'PUBLISHED').length} 个已发布。可在测评管理查看版本及匿名统计。`,
    }
  if (/树洞|举报/.test(text))
    return {
      target: 'tree',
      message: `当前有 ${data.tree.flatMap((post) => post.reports).filter((report) => report.status === 'PENDING').length} 条待处理树洞举报。`,
    }
  if (/反馈|待办/.test(text))
    return {
      target: 'feedback',
      message: `当前有 ${data.feedback.filter((item) => item.status === '待处理').length} 条待处理反馈。`,
    }
  if (/学生|账号/.test(text) && !/教师|老师/.test(text))
    return {
      target: 'accounts',
      message: `学生账号共 ${data.accounts.length} 个，其中 ${data.accounts.filter((item) => item.status === '正常').length} 个正常使用。`,
    }
  if (/教师|老师/.test(text))
    return {
      target: 'teachers',
      message: `教师账号共 ${data.teachers.length} 个，其中 ${data.teachers.filter((item) => item.status === '正常').length} 个正常使用。`,
    }
  if (/设置|资料|密码/.test(text))
    return { target: 'settings', message: '可在个人设置中维护当前账号资料。' }
  return {
    target: 'feedback',
    message: '可以查询问题反馈、学生账号、教师账号、树洞管理、测评管理和个人设置。',
  }
}

function teacherAnswer(text) {
  if (/情绪/.test(text))
    return {
      target: 'emotions',
      message: `近期有情绪记录的学生 ${data.emotions.filter((item) => item.days > 0).length} 人。`,
    }
  if (/预约|待办/.test(text))
    return {
      target: 'bookings',
      message: `当前有 ${data.bookings.filter((item) => canReadRecord('bookings', item) && item.status === 'PENDING').length} 个待确认预约。`,
    }
  if (/求助/.test(text))
    return {
      target: 'emergency',
      message: `当前有 ${data.emergency.filter((item) => canReadRecord('emergency', item) && item.status === 'WAITING_ACK').length} 条待接收求助。`,
    }
  if (/时段|日程/.test(text))
    return {
      target: 'schedule',
      message: `当前开放 ${data.schedule.filter((item) => item.teacherId === session.user?.teacherId && item.status === 'OPEN').length} 个本人时段。`,
    }
  return { target: 'dashboard', message: '可以查询本人预约、日程、紧急求助和学生情绪。' }
}

function ask(text = question.value) {
  const value = text.trim()
  if (!value) return
  answer.value = isAdmin() ? adminAnswer(value) : teacherAnswer(value)
  question.value = ''
}
</script>

<template>
  <div :class="['agent-page', { 'agent-page-admin': isAdmin() }]">
    <div class="page-head">
      <div>
        <div class="eyebrow">WORKSPACE ASSISTANT</div>
        <h1>AI Agent</h1>
        <p>
          {{
            isAdmin()
              ? '查看反馈与账号管理概况，快速进入对应页面。'
              : '查询有来源的咨询事项与情绪记录。'
          }}
        </p>
      </div>
    </div>
    <div class="agent-layout">
      <section class="panel agent-main">
        <div class="agent-orb"><BaseIcon name="sparkles" :size="34" /></div>
        <h2>{{ isAdmin() ? '管理事务，一处掌握' : '有什么需要我协助？' }}</h2>
        <p>
          {{
            isAdmin()
              ? '从反馈处理到账号状态，选择一个问题开始。'
              : '可以查询待办、可预约时段与学生情绪变化。'
          }}
        </p>
        <div class="agent-prompts">
          <button v-for="item in prompts" :key="item" @click="ask(item)">
            {{ item }} <span>↗</span>
          </button>
        </div>
        <div v-if="answer" class="agent-answer">
          <strong>查询结果</strong>
          <p>{{ answer.message }}</p>
          <button class="text-button" @click="router.push(`/app/${answer.target}`)">
            查看来源 →
          </button>
        </div>
        <div class="agent-input">
          <input
            v-model="question"
            :placeholder="isAdmin() ? '输入反馈或账号管理问题' : '输入工作相关问题'"
            @keyup.enter="ask()"
          />
          <button @click="ask()">发送 →</button>
        </div>
      </section>
      <aside class="panel agent-side">
        <h3>使用说明</h3>
        <p>结果只基于当前账号有权查看的信息。</p>
        <div class="rule">✓ 查询结果可跳转来源页面</div>
        <div class="rule">✓ 资料变更由本人确认</div>
        <div class="rule">✓ 访问范围遵循角色权限</div>
      </aside>
    </div>
  </div>
</template>
