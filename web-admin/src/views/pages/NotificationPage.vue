<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import { notificationTypes, pageRequest, post, timeText } from '../../data/supportApi'
import BaseIcon from '../../components/BaseIcon.vue'
import './SupportWorkspace.css'
const router = useRouter()
const rows = ref([])
const type = ref('')
const unread = ref('')
const page = ref(1)
const total = ref(0)
const busy = ref(false)
const error = ref('')
let sequence = 0
async function load() {
  const current = ++sequence
  busy.value = true
  error.value = ''
  try {
    const result = await pageRequest(
      '/me/notifications',
      { type: type.value, unread: unread.value },
      page.value,
    )
    if (current === sequence) {
      rows.value = result.items
      total.value = result.total
    }
  } catch (exception) {
    if (current === sequence) error.value = exception.message
  } finally {
    if (current === sequence) busy.value = false
  }
}
onMounted(load)
function changePage(next) {
  page.value = next
  load()
}
async function open(item) {
  try {
    if (!item.readAt) {
      await post('/me/notifications/' + item.id + '/read')
      window.dispatchEvent(new Event('campus-notifications-updated'))
    }
    const routes = { BOOKING: 'bookings', EMERGENCY: 'emergency', FOLLOW_UP: 'followups' }
    if (routes[item.targetType])
      router.push('/app/' + routes[item.targetType] + '/' + item.targetId)
    else await load()
  } catch (exception) {
    error.value = exception.message
  }
}
async function remove(item) {
  if (busy.value || !window.confirm('删除这条通知？相关业务记录仍可查看。')) return
  busy.value = true
  try {
    await apiRequest('/me/notifications/' + encodeURIComponent(item.id), { method: 'DELETE' })
    window.dispatchEvent(new Event('campus-notifications-updated'))
    if (rows.value.length === 1 && page.value > 1) page.value--
    await load()
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
async function readAll() {
  if (busy.value) return
  try {
    await post(
      '/me/notifications/read-all' + (type.value ? '?type=' + encodeURIComponent(type.value) : ''),
    )
    window.dispatchEvent(new Event('campus-notifications-updated'))
    await load()
  } catch (exception) {
    error.value = exception.message
  }
}
</script>
<template>
  <div class="support-workspace">
    <div class="page-head">
      <div>
        <div class="eyebrow">站内消息</div>
        <h1>通知中心</h1>
        <p>查看预约、求助及随访的最新进度。</p>
      </div>
      <button class="primary" :disabled="busy" @click="readAll">全部标为已读</button>
    </div>
    <p v-if="error" class="form-error">{{ error }}</p>
    <section class="list-panel">
      <div class="list-toolbar">
        <select v-model="type" @change="changePage(1)">
          <option value="">全部类型</option>
          <option v-for="(label, value) in notificationTypes" :key="value" :value="value">
            {{ label }}
          </option></select
        ><select v-model="unread" @change="changePage(1)">
          <option value="">全部消息</option>
          <option value="true">未读</option>
          <option value="false">已读</option></select
        ><span>共 {{ total }} 条</span>
      </div>
      <div class="support-queue">
        <div
          v-for="item in rows"
          :key="item.id"
          class="notice-entry"
          :class="{ unread: !item.readAt }"
        >
          <button class="support-queue-row notification-row" @click="open(item)">
            <span class="support-icon">
              <BaseIcon :name="item.type === 'EMERGENCY' ? 'heart' : 'bell'" :size="22" />
            </span>
            <span class="support-queue-text">
              <strong>{{ item.title }} <i v-if="!item.readAt" class="unread-dot"></i></strong>
              <p>{{ item.summary }}</p>
              <small>{{ notificationTypes[item.type] }} · {{ timeText(item.createdAt) }}</small>
            </span>
          </button>
          <button class="notice-delete" :disabled="busy" @click="remove(item)">删除</button>
        </div>
        <p v-if="!rows.length" class="empty">{{ busy ? '加载中…' : '暂无通知' }}</p>
      </div>
      <div class="support-pagination">
        <button class="secondary" :disabled="busy || page <= 1" @click="changePage(page - 1)">
          上一页</button
        ><span>{{ page }} / {{ Math.max(1, Math.ceil(total / 20)) }}</span
        ><button
          class="secondary"
          :disabled="busy || page * 20 >= total"
          @click="changePage(page + 1)"
        >
          下一页
        </button>
      </div>
    </section>
  </div>
</template>
