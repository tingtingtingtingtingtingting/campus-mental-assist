<script setup>
import './SettingsPage.css'
import { reactive, ref } from 'vue'
import { session, signOut } from '../../data/auth'
import { useRouter } from 'vue-router'
const router = useRouter(),
  profile = reactive({
    name: session.user?.name || '',
    phone: '',
    specialty: '情绪管理、人际关系',
  }),
  password = reactive({ old: '', next: '', confirm: '' }),
  message = ref('')
function saveProfile() {
  session.user.name = profile.name
  sessionStorage.setItem('campus-workspace-session-v2', JSON.stringify(session.user))
  message.value = '资料已保存到当前工作台'
}
function changePassword() {
  message.value =
    password.next && password.next === password.confirm
      ? '密码变更需完成账号验证'
      : '请检查新密码与确认密码'
}
function logout() {
  signOut()
  router.replace('/login')
}
</script>
<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">账户</div>
      <h1>个人设置</h1>
      <p>维护本人资料与账号安全。</p>
    </div>
  </div>
  <div :class="['settings-grid', { 'settings-admin': session.user?.role === 'ADMIN' }]">
    <section class="panel">
      <div class="settings-identity">
        <span>{{ session.user?.name?.slice(0, 1) }}</span>
        <div>
          <strong>{{ session.user?.name }}</strong
          ><small>{{ session.user?.role === 'ADMIN' ? '系统管理员' : '心理教师' }}</small>
        </div>
      </div>
      <h3>个人资料</h3>
      <div class="form-grid single">
        <label>姓名<input v-model="profile.name" /></label
        ><label
          >角色<input
            :value="session.user?.role === 'ADMIN' ? '管理员' : '心理教师'"
            readonly /></label
        ><label>联系电话<input v-model="profile.phone" /></label
        ><label v-if="session.user?.role !== 'ADMIN'"
          >擅长领域<input v-model="profile.specialty"
        /></label>
      </div>
      <button class="primary" @click="saveProfile">保存资料</button>
    </section>
    <section class="panel">
      <h3>账号安全</h3>
      <div class="form-grid single">
        <label>原密码<input v-model="password.old" type="password" /></label
        ><label>新密码<input v-model="password.next" type="password" /></label
        ><label>确认新密码<input v-model="password.confirm" type="password" /></label>
      </div>
      <div class="drawer-actions">
        <button class="secondary" @click="changePassword">修改密码</button
        ><button class="danger-button" @click="logout">退出登录</button>
      </div>
      <p v-if="message" class="form-message">{{ message }}</p>
    </section>
  </div>
</template>
