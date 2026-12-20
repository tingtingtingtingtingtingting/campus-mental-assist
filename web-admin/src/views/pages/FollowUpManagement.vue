<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiRequest } from '../../data/auth'
import {
  displayTime,
  followUpStates,
  isoTime,
  patch,
  post,
  query,
  schoolDateTime,
  stateText,
} from '../../data/consultationApi'
import './ConsultationWorkspace.css'
const props = defineProps({ id: String })
const router = useRouter()
const route = useRoute()
const rows = ref([])
const detail = ref(null)
const status = ref(typeof route.query.status === 'string' ? route.query.status : '')
const page = ref(1)
const total = ref(0)
const error = ref('')
const notice = ref('')
const busy = ref(false)
const action = ref('')
const result = ref('')
const time = ref('')
const purpose = ref('')
let sequence = 0
async function load() {
  const current = ++sequence
  busy.value = true
  error.value = ''
  try {
    if (props.id) {
      const item = await apiRequest('/staff/followups/' + props.id)
      if (current !== sequence) return
      detail.value = item
      time.value = schoolDateTime(item.scheduledAt)
      purpose.value = item.purpose
    } else {
      const data = await query('/staff/followups', { status: status.value }, page.value)
      if (current === sequence) {
        rows.value = data.items
        total.value = data.total
      }
    }
  } catch (exception) {
    if (current === sequence) error.value = exception.message
  } finally {
    if (current === sequence) busy.value = false
  }
}
watch(
  () => props.id,
  () => {
    detail.value = null
    action.value = ''
    notice.value = ''
    page.value = 1
    load()
  },
  { immediate: true },
)
function changePage(next) {
  page.value = next
  load()
}
function selectAction(next) {
  action.value = next
  result.value = ''
}
async function submit() {
  if (busy.value || !detail.value) return
  busy.value = true
  error.value = ''
  try {
    const item = detail.value
    const path = '/staff/followups/' + item.id
    if (action.value === 'edit') {
      if (!time.value || !purpose.value.trim()) throw new Error('请填写随访日期和目的')
      detail.value = await patch(path, {
        version: item.version,
        scheduledAt: isoTime(time.value),
        purpose: purpose.value.trim(),
      })
    } else {
      if (!result.value.trim()) throw new Error('请填写随访结果或取消原因')
      detail.value = await post(path + '/' + action.value, {
        version: item.version,
        ...(action.value === 'complete'
          ? { result: result.value.trim() }
          : { reason: result.value.trim() }),
      })
    }
    action.value = ''
    notice.value = '随访记录已更新'
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div class="consult-workspace">
    <p v-if="error" class="form-error">{{ error }}</p>
    <p v-if="notice" class="consult-notice">{{ notice }}</p>
    <template v-if="!id"
      ><section class="list-panel">
        <div class="list-toolbar">
          <select v-model="status" @change="changePage(1)">
            <option value="">全部状态</option>
            <option v-for="item in followUpStates" :key="item" :value="item">
              {{ stateText(item, 'followups') }}
            </option></select
          ><span>共 {{ total }} 条随访</span>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>学生</th>
                <th>随访安排</th>
                <th>随访目的</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in rows" :key="item.id">
                <td>
                  <strong>{{ item.studentName }}</strong>
                </td>
                <td>{{ displayTime(item.scheduledAt) }}</td>
                <td>{{ item.purpose }}</td>
                <td>
                  <span class="consult-badge" :data-state="item.status">{{
                    stateText(item.status, 'followups')
                  }}</span>
                </td>
                <td>
                  <button class="text-button" @click="router.push('/app/followups/' + item.id)">
                    查看详情 →
                  </button>
                </td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="5" class="empty">{{ busy ? '加载中…' : '暂无随访任务' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="consult-pagination">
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
      </section></template
    >
    <template v-else
      ><button class="back-link" @click="router.push('/app/followups')">← 返回随访列表</button>
      <template v-if="detail"
        ><section class="consult-banner">
          <div>
            <small>咨询随访</small>
            <h2>{{ detail.studentName }}</h2>
            <p>{{ displayTime(detail.scheduledAt) }}</p>
          </div>
          <span class="consult-badge" :data-state="detail.status">{{
            stateText(detail.status, 'followups')
          }}</span>
        </section>
        <div class="detail-grid">
          <section class="panel">
            <h3>随访目的</h3>
            <p class="consult-copy">{{ detail.purpose }}</p>
            <div class="consult-block">
              <h3>随访结果</h3>
              <p class="consult-copy">{{ detail.result || '暂无记录' }}</p>
            </div>
            <RouterLink class="secondary" :to="'/app/students/' + detail.studentId"
              >查看学生档案</RouterLink
            >
          </section>
          <aside class="panel">
            <h3>随访处理</h3>
            <div v-if="detail.status === 'PENDING'" class="consult-action-list">
              <button class="secondary" @click="selectAction('edit')">调整安排</button
              ><button class="primary" @click="selectAction('complete')">完成随访</button
              ><button class="secondary" @click="selectAction('cancel')">取消随访</button>
            </div>
            <form
              v-if="action && detail.status === 'PENDING'"
              class="form-grid single consult-form"
              @submit.prevent="submit"
            >
              <template v-if="action === 'edit'"
                ><label>随访时间<input v-model="time" type="datetime-local" required /></label
                ><label
                  >随访目的<textarea v-model="purpose" maxlength="500" required /></label></template
              ><label v-else
                >{{ action === 'complete' ? '随访结果' : '取消原因'
                }}<textarea
                  v-model="result"
                  :maxlength="action === 'complete' ? 2000 : 500"
                  required
                /></label
              ><button class="primary" :disabled="busy">保存操作</button>
            </form>
            <p v-if="detail.status !== 'PENDING'" class="muted">该随访已处理。</p>
          </aside>
        </div>
      </template>
      <p v-else class="state-panel">{{ busy ? '加载中…' : '随访任务不存在或无权查看' }}</p>
    </template>
  </div>
</template>
