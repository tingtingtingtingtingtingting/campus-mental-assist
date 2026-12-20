<script setup>
import BookingManagement from './BookingManagement.vue'
import StudentArchivePage from './StudentArchivePage.vue'
import FollowUpManagement from './FollowUpManagement.vue'
import './ConsultationPage.css'

defineProps({ section: { type: String, required: true }, id: String })

const tabs = [
  { key: 'bookings', label: '预约工单', description: '接收与处理学生预约' },
  { key: 'students', label: '学生档案', description: '按学生汇集咨询资料' },
  { key: 'followups', label: '咨询与随访', description: '记录后续支持进展' },
]
</script>

<template>
  <div class="consultation-page">
    <div class="page-head consultation-header">
      <div>
        <div class="eyebrow">COUNSELING WORKSPACE</div>
        <h1>咨询管理</h1>
        <p>从预约接收、咨询记录到持续随访，在同一处查看服务进展。</p>
      </div>
    </div>
    <nav class="consultation-tabs" aria-label="咨询管理分类">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.key"
        :to="`/app/${tab.key}`"
        :class="{ selected: section === tab.key }"
      >
        <strong>{{ tab.label }}</strong><small>{{ tab.description }}</small>
      </RouterLink>
    </nav>
    <BookingManagement v-if="section === 'bookings'" :id="id" />
    <StudentArchivePage v-else-if="section === 'students'" :id="id" />
    <FollowUpManagement v-else :id="id" />
  </div>
</template>
