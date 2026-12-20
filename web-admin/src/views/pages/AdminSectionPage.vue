<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import BaseIcon from '../../components/BaseIcon.vue'
import FeedbackManagement from './FeedbackManagement.vue'
import EmergencySettingsPanel from '../../components/EmergencySettingsPanel.vue'
import PeopleManagementPage from './PeopleManagementPage.vue'
import './AdminSectionPage.css'

const props = defineProps({ section: { type: String, required: true }, id: String })
const router = useRouter()
const config = {
  feedback: {
    eyebrow: 'SERVICE DESK',
    title: '问题反馈',
    description: '集中查看学生提出的使用问题，跟踪处理进度与回复记录。',
    icon: 'inbox',
    action: '',
  },
  accounts: {
    eyebrow: 'STUDENT ACCOUNTS',
    title: '学生管理',
    description: '维护学生账号与基础资料，清楚掌握账号启用状态。',
    icon: 'user',
    action: '新增学生',
  },
  teachers: {
    eyebrow: 'FACULTY ACCOUNTS',
    title: '教师管理',
    description: '维护教师资料、服务能力与账号状态。',
    icon: 'user-check',
    action: '新增教师',
  },
}
const current = computed(() => config[props.section] || config.feedback)
</script>

<template>
  <FeedbackManagement v-if="section === 'feedback'" :id="id" />
  <div v-else class="admin-page">
    <header class="admin-hero">
      <div class="admin-hero-copy">
        <span class="admin-eyebrow">{{ current.eyebrow }}</span>
        <h1>{{ current.title }}</h1>
        <p>{{ current.description }}</p>
        <button
          v-if="current.action && !id"
          class="admin-hero-action"
          @click="router.push(`/app/${section}/new`)"
        >
          ＋ {{ current.action }}
        </button>
      </div>
      <div class="admin-hero-art"><BaseIcon :name="current.icon" :size="76" /></div>
    </header>
    <PeopleManagementPage :section="section" :id="id" />
    <EmergencySettingsPanel v-if="section === 'teachers' && !id" />
  </div>
</template>
