<script setup>
import './AgentPage.css'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { data } from '../../data/store'
const router = useRouter(),
  question = ref(''),
  answer = ref(null)
function ask(text = question.value) {
  question.value = text
  let target = 'dashboard',
    message = '可查询当前工作台事项。'
  if (/情绪/.test(text)) {
    target = 'emotions'
    message = `近期有情绪记录的学生 ${data.emotions.filter((x) => x.days > 0).length} 人。`
  } else if (/预约|待办/.test(text)) {
    target = 'bookings'
    message = `当前有 ${data.bookings.filter((x) => x.status === '待确认').length} 个待确认预约。`
  } else if (/求助/.test(text)) {
    target = 'emergency'
    message = `当前有 ${data.emergency.filter((x) => x.status === '待接收').length} 条待接收求助。`
  } else if (/时段/.test(text)) {
    target = 'schedule'
    message = `当前开放 ${data.schedule.filter((x) => x.status === '开放中').length} 个时段。`
  }
  answer.value = { message, target }
  question.value = ''
}
</script>
<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">工作台助手</div>
      <h1>AI Agent</h1>
      <p>查询有来源的工作事项，操作前由老师确认。</p>
    </div>
  </div>
  <div class="agent-layout">
    <div class="panel agent-main">
      <div class="agent-orb">✳</div>
      <h2>有什么需要我协助？</h2>
      <p>可以查询待办、可预约时段与学生情绪变化。</p>
      <div class="agent-prompts">
        <button
          v-for="x in [
            '查看今天待处理的预约',
            '查询开放的咨询时段',
            '查看待接收求助',
            '学生最近的情绪变化',
          ]"
          :key="x"
          @click="ask(x)"
        >
          {{ x }} ↗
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
        <input v-model="question" placeholder="输入工作相关问题" @keyup.enter="ask()" /><button
          @click="ask()"
        >
          发送 →
        </button>
      </div>
    </div>
    <div class="panel agent-side">
      <h3>使用规则</h3>
      <p>结果只基于当前账号可见的信息。</p>
      <div class="rule">✓ 查询结果可追溯</div>
      <div class="rule">✓ 写操作先预览再确认</div>
      <div class="rule">✓ 不检索完整私人聊天或原始录音</div>
    </div>
  </div>
</template>
