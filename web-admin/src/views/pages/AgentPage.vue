<script setup>
import { computed, ref, nextTick, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import BaseIcon from '../../components/BaseIcon.vue'
import { apiRequest } from '../../data/auth'
import { timeText } from '../../data/supportApi'
import { isAdmin } from '../../data/permissions'
import './AgentPage.css'

const router = useRouter()
const question = ref('')
const turns = ref([])
const thread = ref(null)
const busy = ref(false)
const conversations = ref([])
const currentId = ref('')
const historyVisible = ref(false)
const loadError = ref('')
const historyUrl = '/workspace/agent/conversations'
const currentTitle = computed(
  () =>
    conversations.value.find((item) => item.conversationId === currentId.value)?.title || '新对话',
)
const sourceLabels = {
  bookings: '咨询管理',
  schedule: '日程安排',
  emergency: '紧急求助',
  emotions: '学生情绪',
  feedback: '问题反馈',
  tree: '树洞管理',
  assessments: '测评管理',
  teachers: '教师管理',
  accounts: '学生管理',
}
const prompts = computed(() =>
  isAdmin()
    ? [
        '今天星期几？',
        '还有多少条待处理反馈？',
        '查看待审核的树洞举报',
        '有多少个已发布量表？',
        '查看学生账号状态',
        '查看教师账号状态',
      ]
    : [
        '今天星期几？',
        '我今天有哪些待确认预约？',
        '下周有哪些可约时段？',
        '推荐缓解压力的文章',
        '查看当前待接收的求助',
        '最近学生的情绪怎么样？',
      ],
)

async function scrollToEnd() {
  await nextTick()
  if (thread.value) thread.value.scrollTop = thread.value.scrollHeight
}

async function loadConversation(id) {
  if (busy.value) return
  busy.value = true
  loadError.value = ''
  try {
    if (!id) {
      conversations.value = await apiRequest(historyUrl)
      id = conversations.value[0]?.conversationId
    }
    turns.value = id ? await apiRequest(historyUrl + '/' + encodeURIComponent(id)) : []
    currentId.value = id || ''
    question.value = ''
    historyVisible.value = false
    scrollToEnd()
  } catch (error) {
    loadError.value = error.message
  } finally {
    busy.value = false
  }
}

onMounted(() => loadConversation())

function newConversation() {
  currentId.value = ''
  turns.value = []
  question.value = ''
  historyVisible.value = false
  loadError.value = ''
}

function sendOnEnter(event) {
  if (event.isComposing) return
  event.preventDefault()
  ask()
}

async function ask(value = question.value) {
  const text = value.trim()
  if (!text || busy.value) return
  question.value = ''
  busy.value = true
  turns.value.push({ question: text, answer: null, error: '' })
  const turn = turns.value.at(-1)
  scrollToEnd()
  try {
    const answer = await apiRequest('/workspace/agent', {
      method: 'POST',
      body: { question: text, conversationId: currentId.value || null },
    })
    turn.answer = answer
    const conversationId = answer.conversationId
    const title = currentId.value ? currentTitle.value : text
    currentId.value = conversationId
    conversations.value = [
      { conversationId, title, updatedAt: new Date().toISOString() },
      ...conversations.value.filter((item) => item.conversationId !== conversationId),
    ]
  } catch (failure) {
    turn.error = failure.message
    if (!question.value) question.value = text
  } finally {
    busy.value = false
    scrollToEnd()
  }
}
</script>

<template>
  <main :class="['agent-page', { 'agent-page-admin': isAdmin() }]">
    <header class="agent-heading">
      <span class="agent-symbol"><BaseIcon name="sparkles" :size="24" /></span>
      <div>
        <h1>AI 助手</h1>
        <p>{{ isAdmin() ? '日常问答与管理事务' : '日常问答与咨询工作' }}</p>
      </div>
      <div class="agent-header-actions">
        <button
          class="agent-history-toggle"
          :aria-expanded="historyVisible"
          @click="historyVisible = !historyVisible"
        >
          <BaseIcon name="message" :size="18" /> 历史对话
        </button>
        <button class="agent-new" :disabled="busy || !turns.length" @click="newConversation">
          ＋ 新对话
        </button>
      </div>
    </header>
    <p v-if="loadError" class="agent-error" role="alert">
      {{ loadError }} <button class="agent-source" @click="loadConversation()">重新加载</button>
    </p>
    <section class="agent-sheet">
      <aside v-if="historyVisible" class="agent-history" aria-label="历史对话">
        <div class="agent-history-head">
          <strong>历史对话</strong>
          <button aria-label="关闭历史对话" @click="historyVisible = false">×</button>
        </div>
        <p v-if="!conversations.length">还没有历史对话</p>
        <button
          v-for="item in conversations"
          :key="item.conversationId"
          class="agent-history-item"
          :class="{ selected: item.conversationId === currentId }"
          :disabled="busy"
          @click="loadConversation(item.conversationId)"
        >
          <span>{{ item.title }}</span>
          <small>{{ timeText(item.updatedAt) }}</small>
        </button>
      </aside>
      <div ref="thread" class="agent-thread" role="log" aria-live="polite">
        <div v-if="!turns.length" class="agent-intro">
          <h2>{{ busy ? '正在加载对话…' : '你好，今天想聊些什么？' }}</h2>
          <div v-if="!busy" class="agent-shortcuts">
            <button v-for="item in prompts" :key="item" @click="ask(item)">{{ item }} ↗</button>
          </div>
        </div>
        <h2 v-else class="agent-thread-title">{{ currentTitle }}</h2>
        <article v-for="(turn, index) in turns" :key="index" class="agent-turn">
          <p class="agent-question">{{ turn.question }}</p>
          <div class="agent-reply">
            <span class="agent-avatar"><BaseIcon name="sparkles" :size="18" /></span>
            <div class="agent-answer">
              <p v-if="turn.error" class="agent-error" role="alert">{{ turn.error }}</p>
              <p v-else-if="!turn.answer" class="agent-loading">正在思考…</p>
              <template v-else>
                <p>
                  <template
                    v-for="(part, i) in turn.answer.message.split(/(\*\*[^*\n]+\*\*)/g)"
                    :key="i"
                  >
                    <strong v-if="i % 2">{{ part.slice(2, -2) }}</strong>
                    <template v-else>{{ part }}</template>
                  </template>
                </p>
                <ul v-if="turn.answer.cards.length">
                  <li v-for="card in turn.answer.cards" :key="card.id">
                    <BaseIcon
                      :name="
                        card.kind === 'ARTICLE'
                          ? 'book'
                          : card.kind === 'TEACHER'
                            ? 'user'
                            : 'calendar'
                      "
                      :size="21"
                    />
                    <div>
                      <strong>{{ card.title }}</strong>
                      <span>{{ card.detail }}</span>
                    </div>
                  </li>
                </ul>
                <button
                  v-if="turn.answer.section"
                  class="agent-source"
                  @click="router.push('/app/' + turn.answer.section)"
                >
                  打开{{ sourceLabels[turn.answer.section] }} →
                </button>
              </template>
            </div>
          </div>
        </article>
      </div>
      <form class="agent-compose" @submit.prevent="ask()">
        <textarea
          v-model="question"
          rows="2"
          maxlength="500"
          aria-label="发送消息"
          placeholder="输入问题，或接着上面的话题聊聊…"
          @keydown.enter.exact="sendOnEnter"
        ></textarea>
        <div class="agent-actions">
          <span>Enter 发送 · Shift + Enter 换行</span>
          <button :disabled="busy || !question.trim()">发送 ↑</button>
        </div>
      </form>
    </section>
  </main>
</template>
