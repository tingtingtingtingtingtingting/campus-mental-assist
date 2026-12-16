<script setup>
import './SchedulePage.css'
import { computed, reactive, ref } from 'vue'
import { data, addItem, updateItem } from '../../data/store'
import { session } from '../../data/auth'
import { isAdmin } from '../../data/permissions'
const visibleSlots = computed(() =>
  isAdmin()
    ? data.schedule
    : data.schedule.filter((item) => item.teacherId === session.user?.teacherId),
)
const view = ref('周'),
  selected = ref(null),
  creating = ref(false)
const form = reactive({
  date: '',
  start: '09:00',
  end: '10:00',
  mode: '线下咨询',
  place: '心理咨询室',
  capacity: 1,
  note: '',
})
const dates = computed(() => {
  const count = view.value === '日' ? 1 : view.value === '周' ? 7 : 35
  return Array.from({ length: count }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() + i)
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      weekday: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
    }
  })
})
function create() {
  if (!form.date || form.end <= form.start) return
  addItem('schedule', {
    id: `slot_${Date.now()}`,
    teacherId: session.user?.teacherId,
    date: form.date,
    time: `${form.start}—${form.end}`,
    mode: form.mode,
    capacity: `${form.capacity}人`,
    used: '0人',
    status: '开放中',
    place: form.place,
    note: form.note,
  })
  creating.value = false
}
function close() {
  if (!selected.value || selected.value.used !== '0人') return
  updateItem('schedule', selected.value.id, { status: '已关闭' })
  selected.value = null
}
function closeDrawer() {
  creating.value = false
  selected.value = null
}
</script>
<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">咨询安排</div>
      <h1>日程</h1>
      <p>查看占用情况并发布可预约时段。</p>
    </div>
    <button class="primary" @click="creating = true">＋ 发布时段</button>
  </div>
  <div class="calendar-toolbar">
    <div>
      <button
        v-for="x in ['月', '周', '日']"
        :key="x"
        :class="{ selected: view === x }"
        @click="view = x"
      >
        {{ x }}
      </button>
    </div>
    <strong
      >{{ new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' }) }} ·
      {{ view }}视图</strong
    ><span>今天</span>
  </div>
  <div class="schedule-grid" :class="view">
    <div v-for="d in dates" :key="d.key" class="schedule-day">
      <strong
        >{{ d.label }} <small>周{{ d.weekday }}</small></strong
      ><button
        v-for="slot in visibleSlots.filter(
          (x) => x.date === d.key || x.date === d.label.replace('/', '月') + '日',
        )"
        :key="slot.id"
        class="slot-chip"
        @click="selected = slot"
      >
        <b>{{ slot.time }}</b><span>{{ slot.mode }} · {{ slot.status }}</span>
      </button>
    </div>
  </div>
  <section class="panel">
    <div class="panel-head">
      <div>
        <h3>开放时段</h3>
        <p>已被预约的时段需先处理改约</p>
      </div>
    </div>
    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th>日期</th>
            <th>时间</th>
            <th>方式</th>
            <th>容量</th>
            <th>已预约</th>
            <th>状态</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="slot in visibleSlots" :key="slot.id">
            <td>{{ slot.date }}</td>
            <td>{{ slot.time }}</td>
            <td>{{ slot.mode }}</td>
            <td>{{ slot.capacity }}</td>
            <td>{{ slot.used }}</td>
            <td>{{ slot.status }}</td>
            <td><button class="text-button" @click="selected = slot">查看 →</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
  <div v-if="creating || selected" class="drawer-backdrop" @click.self="closeDrawer">
    <aside class="drawer">
      <div class="drawer-head">
        <div>
          <div class="eyebrow">咨询时段</div>
          <h2>{{ creating ? '发布时段' : '时段详情' }}</h2>
        </div>
        <button class="close" @click="closeDrawer">×</button>
      </div>
      <div class="drawer-body">
        <template v-if="creating"
          ><div class="form-grid single">
            <label>日期<input v-model="form.date" type="date" /></label
            ><label>开始时间<input v-model="form.start" type="time" /></label
            ><label>结束时间<input v-model="form.end" type="time" /></label
            ><label
              >咨询方式<select v-model="form.mode">
                <option>线下咨询</option>
                <option>线上咨询</option>
              </select></label
            ><label>地点或会议方式<input v-model="form.place" /></label
            ><label>可预约人数<input v-model.number="form.capacity" type="number" min="1" /></label
            ><label>备注<textarea v-model="form.note"></textarea></label>
          </div>
          <button class="primary" @click="create">发布时段</button></template
        ><template v-else
          ><div class="detail-card">
            <h3>{{ selected.date }} · {{ selected.time }}</h3>
            <p>{{ selected.mode }} · 已预约 {{ selected.used }} / {{ selected.capacity }}</p>
            <p>状态：{{ selected.status }}</p>
          </div>
          <div v-if="selected.used !== '0人'" class="info-strip">
            此时段已有预约，调整前请先进入改约流程。
          </div>
          <button class="secondary" :disabled="selected.used !== '0人'" @click="close">
            关闭时段
          </button></template
        >
      </div>
    </aside>
  </div>
</template>
