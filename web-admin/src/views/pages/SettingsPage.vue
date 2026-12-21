<script setup>
import PasswordField from '../../components/PasswordField.vue'
import NotificationPreferences from '../../components/NotificationPreferences.vue'
import './SettingsPage.css'
import { onMounted, reactive, ref } from 'vue'
import {
  apiRequest,
  clearLocalSession,
  mediaUrl,
  session,
  signOut,
  updateProfile,
} from '../../data/auth'
import { useRouter } from 'vue-router'

const router = useRouter()
const profile = reactive({
  name: session.user?.name || '',
  phone: session.user?.contactPhone || '',
  specialty: (session.user?.specialties || []).join('、'),
  introduction: session.user?.introduction || '',
  avatarMediaId: session.user?.avatarMediaId || null,
  version: session.user?.version || 1,
})
const password = reactive({ old: '', next: '', confirm: '' })
const avatarFile = ref(null)
const avatarUrl = ref('')
const busy = ref(false)
const message = ref('')

function loadProfile(value) {
  profile.name = value.name || ''
  profile.phone = value.contactPhone || ''
  profile.specialty = (value.specialties || []).join('、')
  profile.introduction = value.introduction || ''
  profile.avatarMediaId = value.avatarMediaId || null
  profile.version = value.version
}

async function loadAvatar() {
  avatarUrl.value = profile.avatarMediaId
    ? mediaUrl((await apiRequest('/media/' + profile.avatarMediaId + '/access')).url)
    : ''
}

onMounted(async () => {
  try {
    const value = await apiRequest('/me')
    loadProfile(value)
    updateProfile(value)
    await loadAvatar()
  } catch (error) {
    message.value = error.message
  }
})

function pickAvatar(event) {
  avatarFile.value = event.target.files?.[0] || null
}

async function saveProfile() {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    let avatarMediaId = profile.avatarMediaId
    if (avatarFile.value) {
      const file = new FormData()
      file.append('file', avatarFile.value)
      file.append('purpose', 'AVATAR')
      avatarMediaId = (await apiRequest('/media', { method: 'POST', body: file })).id
    }
    const body = {
      version: profile.version,
      name: profile.name.trim(),
      contactPhone: profile.phone.trim() || null,
      avatarMediaId,
    }
    if (session.user?.role === 'TEACHER') {
      body.specialties = profile.specialty
        .split(/[、,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
      body.introduction = profile.introduction.trim() || null
    }
    const value = await apiRequest('/me/profile', { method: 'PATCH', body })
    updateProfile(value)
    loadProfile(value)
    avatarFile.value = null
    await loadAvatar()
    message.value = '个人资料已保存'
  } catch (error) {
    message.value = error.message
  } finally {
    busy.value = false
  }
}

async function changePassword() {
  if (busy.value) return
  if (!password.old || !password.next || password.next !== password.confirm) {
    message.value = '请填写原密码及一致的新密码'
    return
  }
  busy.value = true
  try {
    await apiRequest('/auth/change-password', {
      method: 'POST',
      body: { currentPassword: password.old, newPassword: password.next },
    })
    clearLocalSession()
    await router.replace('/login')
  } catch (error) {
    message.value = error.message
  } finally {
    password.old = password.next = password.confirm = ''
    busy.value = false
  }
}

async function logout() {
  try {
    await signOut()
  } catch {
    // Local session has been cleared even if the connection was interrupted.
  }
  await router.replace('/login')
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
        <img v-if="avatarUrl" :src="avatarUrl" alt="头像" class="settings-avatar" />
        <span v-else>{{ session.user?.name?.slice(0, 1) }}</span>
        <div>
          <strong>{{ session.user?.name }}</strong>
          <small>{{ session.user?.role === 'ADMIN' ? '系统管理员' : '心理教师' }}</small>
        </div>
      </div>
      <h3>个人资料</h3>
      <div class="form-grid single">
        <label>姓名<input v-model="profile.name" /></label>
        <label
          >角色<input :value="session.user?.role === 'ADMIN' ? '管理员' : '心理教师'" readonly
        /></label>
        <label>联系电话<input v-model="profile.phone" /></label>
        <template v-if="session.user?.role === 'TEACHER'">
          <label>擅长领域<input v-model="profile.specialty" placeholder="用顿号分隔" /></label>
          <label>个人简介<textarea v-model="profile.introduction" rows="3" /></label>
        </template>
        <label
          >头像<input type="file" accept="image/png,image/jpeg,image/gif" @change="pickAvatar"
        /></label>
      </div>
      <button class="primary" :disabled="busy" @click="saveProfile">保存资料</button>
    </section>
    <section class="panel">
      <h3>账号安全</h3>
      <div class="form-grid single">
        <label
          >原密码<PasswordField v-model="password.old" autocomplete="current-password"
         /></label>
        <label
          >新密码<PasswordField v-model="password.next" autocomplete="new-password"
         /></label>
        <label
          >确认新密码<PasswordField v-model="password.confirm" autocomplete="new-password"
         /></label>
      </div>
      <div class="drawer-actions">
        <button class="secondary" :disabled="busy" @click="changePassword">修改密码</button>
        <button class="danger-button" @click="logout">退出登录</button>
      </div>
      <p v-if="message" class="form-message" role="status">{{ message }}</p>
    </section>
    <NotificationPreferences v-if="session.user?.role === 'TEACHER'" />
  </div>
</template>
