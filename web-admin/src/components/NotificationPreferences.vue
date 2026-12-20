<script setup>
import { ref, onMounted } from 'vue'
import { apiRequest } from '../data/auth'
import { patch, preferenceFields } from '../data/supportApi'
import '../views/pages/SupportWorkspace.css'
const form = ref(null)
const busy = ref(false)
const error = ref('')
const notice = ref('')
onMounted(async () => {
  try {
    form.value = await apiRequest('/me/notification-preferences')
  } catch (exception) {
    error.value = exception.message
  }
})
async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    form.value = await patch('/me/notification-preferences', form.value)
    notice.value = '通知偏好已保存'
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="panel">
    <h3>消息通知</h3>
    <p class="muted">设置普通站内消息接收偏好，紧急求助必要通知始终保留。</p>
    <p v-if="error" class="form-error">{{ error }}</p>
    <p v-if="notice" class="support-notice">{{ notice }}</p>
    <div v-if="form" class="form-grid single">
      <label v-for="item in preferenceFields" :key="item[0]" class="support-check"
        ><input v-model="form[item[0]]" type="checkbox" />{{ item[1] }}</label
      ><button class="primary" :disabled="busy" @click="save">保存通知偏好</button>
    </div>
  </section>
</template>
