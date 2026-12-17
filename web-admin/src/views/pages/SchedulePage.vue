<script setup>
import './SchedulePage.css'
import { computed, reactive, ref } from 'vue'
import { data, addItem, updateItem } from '../../data/store'
import { session } from '../../data/auth'
import { dateKey, timeAt, timeRange, statusLabel, overlaps } from '../../data/business'

const view = ref('周')
const offset = ref(0)
const selected = ref(null)
const creating = ref(false)
const error = ref('')
const form = reactive({
  date: dateKey(1),
  start: '09:00',
  end: '10:00',
  location: '心理中心 201 室',
  note: '',
  repeat: 1,
})
const visibleSlots = computed(() =>
  data.schedule
    .filter((item) => item.teacherId === session.user?.teacherId)
    .sort((a, b) => a.startAt.localeCompare(b.startAt)),
)
const count = computed(() => ({ 日: 1, 周: 7, 月: 35 })[view.value])
const dates = computed(() =>
  Array.from({ length: count.value }, (_, i) => dateKey(offset.value + i)),
)

function create() {
  error.value = ''
  if (!form.date || !form.location.trim() || form.end <= form.start) {
    error.value = '请填写有效的日期、起止时间和咨询地点。'
    return
  }
  const candidates = Array.from({ length: Number(form.repeat) }, (_, index) => {
    const day = new Date(`${form.date}T12:00:00+08:00`)
    day.setDate(day.getDate() + index * 7)
    const date = day.toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
    return {
      id: `slot_${Date.now()}_${index}`,
      teacherId: session.user.teacherId,
      startAt: timeAt(date, form.start),
      endAt: timeAt(date, form.end),
      location: form.location.trim(),
      note: form.note.trim(),
      status: 'OPEN',
      version: 1,
      createdAt: new Date().toISOString(),
    }
  })
  if (
    candidates.some(
      (candidate) =>
        Date.parse(candidate.startAt) <= Date.now() ||
        data.schedule.some(
          (slot) =>
            !['CLOSED', 'EXPIRED'].includes(slot.status) &&
            (slot.teacherId === candidate.teacherId || slot.location === candidate.location) &&
            overlaps(slot, candidate),
        ),
    )
  ) {
    error.value = '所选时段已过期，或与教师、咨询地点的现有安排冲突。'
    return
  }
  candidates.forEach((candidate) => addItem('schedule', candidate))
  creating.value = false
}

function closeSlot() {
  if (selected.value?.status !== 'OPEN') return
  updateItem('schedule', selected.value.id, {
    status: 'CLOSED',
    version: selected.value.version + 1,
  })
  selected.value = null
}

function closeDrawer() {
  creating.value = false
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
    <button class="primary" @click="creating = true">＋ 发布时段</button>
  </div>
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
        v-for="slot in visibleSlots.filter((item) => item.startAt.startsWith(day))"
        :key="slot.id"
        class="slot-chip"
        :data-state="slot.status"
        @click="selected = slot"
      >
        <b>{{ timeRange(slot).slice(11) }}</b><span>{{ slot.location }}</span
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
            <td>{{ timeRange(slot) }}</td>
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
        <h2>{{ creating ? '发布时段' : '时段详情' }}</h2>
        <button class="close" @click="closeDrawer">×</button>
      </div>
      <div class="drawer-body">
        <form v-if="creating" class="form-grid single" @submit.prevent="create">
          <label>日期<input v-model="form.date" type="date" :min="dateKey()" required /></label>
          <label>开始时间<input v-model="form.start" type="time" required /></label>
          <label>结束时间<input v-model="form.end" type="time" required /></label>
          <label>咨询地点<input v-model="form.location" required /></label>
          <label
            >重复发布<select v-model.number="form.repeat">
              <option :value="1">仅此一次</option>
              <option :value="2">连续两周</option>
              <option :value="4">连续四周</option>
            </select></label
          >
          <label>备注<textarea v-model="form.note" /></label>
          <p v-if="error" class="form-error">{{ error }}</p>
          <button class="primary" type="submit">发布时段</button>
        </form>
        <template v-else
          ><div class="detail-card">
            <h3>{{ timeRange(selected) }}</h3>
            <p>{{ selected.location }}</p>
            <p>{{ statusLabel(selected.status, 'schedule') }}</p>
            <p>{{ selected.note }}</p>
          </div>
          <button class="secondary" :disabled="selected.status !== 'OPEN'" @click="closeSlot">
            关闭时段
          </button></template
        >
      </div>
    </aside>
  </div>
</template>
