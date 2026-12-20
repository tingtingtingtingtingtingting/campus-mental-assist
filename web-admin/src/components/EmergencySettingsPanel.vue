<script setup>
import { ref, onMounted } from 'vue'
import { apiRequest } from '../data/auth'
import { patch } from '../data/supportApi'
import '../views/pages/SupportWorkspace.css'
const form = ref(null)
const expanded = ref(false)
const busy = ref(false)
const error = ref('')
const notice = ref('')
async function load() {
  try {
    form.value = await apiRequest('/admin/emergency-settings')
  } catch (exception) {
    error.value = exception.message
  }
}
onMounted(load)
function add(key) {
  form.value[key].push({
    id: 'contact_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    label: '',
    phone: '',
    description: '',
  })
}
function remove(key, index) {
  form.value[key].splice(index, 1)
}
async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const item = form.value
    form.value = await patch('/admin/emergency-settings', {
      version: item.version,
      ackTimeoutSeconds: Number(item.ackTimeoutSeconds),
      serviceDescription: item.serviceDescription,
      publicContacts: item.publicContacts,
      backupContacts: item.backupContacts,
      channels: item.channels,
    })
    notice.value = '求助接收配置已保存'
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="panel support-settings-panel">
    <div class="panel-head">
      <div>
        <h3>紧急求助接收配置</h3>
        <p v-if="form">
          接收教师 {{ form.receiverCount }} 人 · 未结工单 {{ form.openRequestCount }} 条 ·
          超时待接收 {{ form.overdueRequestCount }} 条
        </p>
      </div>
      <button class="secondary" @click="expanded = !expanded">
        {{ expanded ? '收起配置' : '管理配置' }}
      </button>
    </div>
    <p v-if="error" class="form-error">{{ error }}</p>
    <p v-if="notice" class="support-notice">{{ notice }}</p>
    <form v-if="expanded && form" class="form-grid single" @submit.prevent="save">
      <label
        >接单时限（秒）<input
          v-model.number="form.ackTimeoutSeconds"
          type="number"
          min="30"
          max="86400"
          required
      /></label>
      <label>公开服务说明<textarea v-model="form.serviceDescription" maxlength="1000" /></label>
      <div
        v-for="group in [
          ['publicContacts', '学生可见联系方式'],
          ['backupContacts', '学校备用联络方式'],
        ]"
        :key="group[0]"
      >
        <h3>{{ group[1] }}</h3>
        <div v-for="(item, index) in form[group[0]]" :key="item.id" class="support-contact-row">
          <input v-model="item.label" placeholder="联系人或服务名称" maxlength="128" required />
          <input v-model="item.phone" placeholder="联系电话" maxlength="32" />
          <input v-model="item.description" placeholder="服务说明" maxlength="300" />
          <button type="button" class="text-button" @click="remove(group[0], index)">移除</button>
        </div>
        <button type="button" class="secondary" @click="add(group[0])">＋ 添加联系方式</button>
      </div>
      <p class="muted">
        站内消息已启用。教师接收资格在教师账号详情中设置，公开联系方式应填写校方实际公布的信息。
      </p>
      <button class="primary" :disabled="busy">保存配置</button>
    </form>
  </section>
</template>
