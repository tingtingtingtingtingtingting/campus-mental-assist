<script setup>
import './LoginView.css'
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { signIn } from '../data/auth'
import { homePath } from '../data/permissions'
const router = useRouter(),
  route = useRoute()
const account = ref(''),
  password = ref(''),
  visible = ref(false),
  busy = ref(false),
  error = ref('')
async function login() {
  error.value = ''
  if (!account.value.trim() || !password.value) {
    error.value = '请输入账号和密码'
    return
  }
  busy.value = true
  try {
    await signIn(account.value.trim(), password.value)
    const redirect = route.query.redirect
    await router.replace(
      typeof redirect === 'string' && redirect.startsWith('/app/') ? redirect : homePath(),
    )
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
    password.value = ''
  }
}
</script>
<template>
  <div class="login-page">
    <div class="login-brand">
      <div class="brand-mark">晴</div>
      <strong>晴语小筑</strong>
    </div>
    <div class="login-layout">
      <div class="login-story">
        <div class="eyebrow light">高校心理辅助系统 · 工作空间</div>
        <h1>让每一份关注，<br />都得到温柔回应。</h1>
        <p>从咨询预约到持续随访，将值得关注的线索汇聚在一处，让支持更及时、更有序。</p>
        <div class="story-line">
          <span>01 · 及时接收</span><span>02 · 审慎核查</span><span>03 · 持续陪伴</span>
        </div>
      </div>
      <div class="login-card">
        <div class="eyebrow">欢迎使用</div>
        <h2>登录工作台</h2>
        <p>请使用学校分配的教师或管理员账号。</p>
        <form @submit.prevent="login">
          <label
            >账号<input v-model="account" autocomplete="username" placeholder="请输入账号" /></label
          ><label
            >密码
            <div class="password-field">
              <input
                v-model="password"
                :type="visible ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="请输入密码"
              /><button type="button" class="plain" @click="visible = !visible">
                {{ visible ? '隐藏' : '显示' }}
              </button>
            </div></label
          ><button class="primary full" :disabled="busy">
            {{ busy ? '正在验证...' : '登录' }}
          </button>
        </form>
        <p v-if="error" class="form-message">{{ error }}</p>
      </div>
    </div>
  </div>
</template>
