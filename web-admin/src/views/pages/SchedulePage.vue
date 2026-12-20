<script setup>
import './SchedulePage.css'
import { computed, reactive, ref, watch } from 'vue'
import {
  all,
  displaySlot,
  patch,
  post,
  schoolDate,
  schoolDateTime,
} from '../../data/consultationApi'
import { dateKey, timeAt, statusLabel } from '../../data/business'

const view = ref('周')
const offset = ref(0)
const selected = ref(null)
const creating = ref(false)
const editing = ref(false)
const error = ref('')
const busy = ref(false)
const visibleSlots = ref([])
const form = reactive({
  date: dateKey(1),
  start: '09:00',
  end: '10:00',
  location: '',
  note: '',
  repeat: 1,
})
const count = computed(() => ({ 日: 1, 周: 7, 月: 35 })[view.value])
const dates = computed(() =>
  Array.from({ length: count.value }, (_, i) => dateKey(offset.value + i)),
)
let sequence = 0

async function load() {
  const current = ++sequence
  busy.value = true
  error.value = ''
  try {
    const rows = await all('/staff/slots', { from: dates.value[0], to: dates.value.at(-1) })
    if (current === sequence) visibleSlots.value = rows
  } catch (exception) {
    if (current === sequence) error.value = exception.message
  } finally {
    if (current === sequence) busy.value = false
  }
}
watch(dates, load, { immediate: true })

function startCreating() {
  selected.value = null
  editing.value = false
  creating.value = true
  form.date = dateKey(1)
  form.repeat = 1
  error.value = ''
}

function startEditing() {
  const slot = selected.value
  editing.value = true
  form.date = schoolDate(slot.startAt)
  form.start = schoolDateTime(slot.startAt).slice(11)
  form.end = schoolDateTime(slot.endAt).slice(11)
  form.location = slot.location
  form.note = slot.note || ''
}

async function create() {
  if (busy.value) return
  error.value = ''
  if (!form.date || !form.location.trim() || form.end <= form.start) {
    error.value = '请填写有效的日期、起止时间和咨询地点。'
    return
  }
  busy.value = true
  try {
    const candidates = Array.from(
      { length: editing.value ? 1 : Number(form.repeat) },
      (_, index) => {
        const day = new Date(form.date + 'T12:00:00+08:00')
        const date = schoolDate(new Date(day.getTime() + index * 7 * 86400000))
        return {
          startAt: timeAt(date, form.start),
          endAt: timeAt(date, form.end),
          location: form.location.trim(),
          note: form.note.trim(),
        }
      },
    )
    if (editing.value)
      await patch('/staff/slots/' + selected.value.id, {
        ...candidates[0],
        version: selected.value.version,
      })
    else await post('/staff/slots/batch', { slots: candidates })
    closeDrawer()
    await load()
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
async function closeSlot() {
  if (selected.value?.status !== 'OPEN' || busy.value) return
  busy.value = true
  try {
    await post('/staff/slots/' + selected.value.id + '/close', { version: selected.value.version })
    closeDrawer()
    await load()
  } catch (exception) {
    error.value = exception.message
  } finally {
    busy.value = false
  }
}
function closeDrawer() {
  creating.value = false
  editing.value = false
  selected.value = null
  error.value = ''
}
</script>

<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">咨询安排</div>
      <h1>日程</h1>
      <p>发布线下一对一咨询时段，管理咨询地点与占用情况。</p>
    </div>
    <button class="primary" @click="startCreating">＋ 发布时段</button>
  </div>
  <p v-if="error && !creating && !selected" class="form-error">{{ error }}</p>
  <div class="calendar-toolbar">
    <div>
      <button
        v-for="item in ['月', '周', '日']"
        :key="item"
        :class="{ selected: view === item }"
        @click="view = item"
      >
        {{ item }}
      </button>
    </div>
    <strong>{{ dates[0] }} 至 {{ dates.at(-1) }}</strong>
    <div>
      <button @click="offset -= count">‹</button><button @click="offset = 0">今天</button
      ><button @click="offset += count">›</button>
    </div>
  </div>
  <div class="schedule-grid" :class="view">
    <div v-for="day in dates" :key="day" class="schedule-day">
      <strong>{{ day.slice(5) }}</strong>
      <button
        v-for="slot in visibleSlots.filter((item) => schoolDate(item.startAt) === day)"
        :key="slot.id"
        class="slot-chip"
        :data-state="slot.status"
        @click="selected = slot"
      >
        <b>{{ displaySlot(slot).slice(11) }}</b><span>{{ slot.location }}</span
        ><span>{{ statusLabel(slot.status, 'schedule') }}</span>
      </button>
    </div>
  </div>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h3>咨询时段</h3>
        <p>每个时段安排一名学生，已被预约的时段需先处理改约。</p>
      </div>
    </div>
    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th>日期与时间</th>
            <th>咨询地点</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="slot in visibleSlots" :key="slot.id">
            <td>{{ displaySlot(slot) }}</td>
            <td>{{ slot.location }}</td>
            <td>
              <span class="badge" :class="slot.status === 'OPEN' ? 'green' : 'blue'">{{
                statusLabel(slot.status, 'schedule')
              }}</span>
            </td>
            <td><button class="text-button" @click="selected = slot">查看 →</button></td>
          </tr>
          <tr v-if="!visibleSlots.length">
            <td colspan="4" class="empty">暂无咨询时段</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
  <div v-if="creating || selected" class="drawer-backdrop" @click.self="closeDrawer">
    <aside class="drawer">
      <div class="drawer-head">
        <h2>{{ editing ? '编辑时段' : creating ? '发布时段' : '时段详情' }}</h2>
        <button class="close" @click="closeDrawer">×</button>
      </div>
      <div class="drawer-body">
        <form v-if="creating || editing" class="form-grid single" @submit.prevent="create">
          <label>日期<input v-model="form.date" type="date" :min="dateKey()" required /></label>
          <label>开始时间<input v-model="form.start" type="time" required /></label>
          <label>结束时间<input v-model="form.end" type="time" required /></label>
          <label>咨询地点<input v-model="form.location" required /></label>
          <label v-if="!editing"
            >重复发布<select v-model.number="form.repeat">
              <option :value="1">仅此一次</option>
              <option :value="2">连续两周</option>
              <option :value="4">连续四周</option>
            </select></label
          >
          <label>备注<textarea v-model="form.note" /></label>
          <p v-if="error" class="form-error">{{ error }}</p>
          <button class="primary" type="submit" :disabled="busy">
            {{ editing ? '保存时段' : '发布时段' }}
          </button>
        </form>
        <template v-else
          ><div class="detail-card">
            <h3>{{ displaySlot(selected) }}</h3>
            <p>{{ selected.location }}</p>
            <p>{{ statusLabel(selected.status, 'schedule') }}</p>
            <p>{{ selected.note }}</p>
          </div>
          <p v-if="error" class="form-error">{{ error }}</p>
          <button
            class="secondary"
            :disabled="busy || selected.status !== 'OPEN'"
            @click="startEditing"
          >
            编辑时段</button
          ><button
            class="secondary"
            :disabled="busy || selected.status !== 'OPEN'"
            @click="closeSlot"
          >
            关闭时段
          </button></template
        >
      </div>
    </aside>
  </div>
</template>
