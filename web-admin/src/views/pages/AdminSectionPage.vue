<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { data } from '../../data/store'
import BaseIcon from '../../components/BaseIcon.vue'
import CollectionPage from './CollectionPage.vue'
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
const records = computed(() => data[props.section] || [])
const stats = computed(() => {
  if (props.section === 'feedback')
    return [
      { label: '全部反馈', value: records.value.length, tone: 'blue' },
      {
        label: '待处理',
        value: records.value.filter((item) => item.status === '待处理').length,
        tone: 'orange',
      },
      {
        label: '处理中',
        value: records.value.filter((item) => item.status === '处理中').length,
        tone: 'teal',
      },
      {
        label: '已处理',
        value: records.value.filter((item) => item.status === '已处理').length,
        tone: 'violet',
      },
    ]
  return [
    { label: '账号总数', value: records.value.length, tone: 'blue' },
    {
      label: '正常使用',
      value: records.value.filter((item) => item.status === '正常').length,
      tone: 'teal',
    },
    {
      label: '已停用',
      value: records.value.filter((item) => item.status === '已停用').length,
      tone: 'orange',
    },
  ]
})
</script>

<template>
  <div class="admin-page">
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
    <div :class="['admin-stats', { three: stats.length === 3 }]">
      <div v-for="item in stats" :key="item.label" :class="['admin-stat', item.tone]">
        <span>{{ item.label }}</span><strong>{{ item.value }}</strong>
      </div>
    </div>
    <CollectionPage :section="section" :id="id" embedded />
  </div>
</template>
