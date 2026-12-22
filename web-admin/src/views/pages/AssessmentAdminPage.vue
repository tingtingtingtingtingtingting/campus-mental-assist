<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  assessmentCatalog as data,
  loadCatalog,
  loadScaleLogs,
  createVersionDraft,
  saveScale,
  setScaleAvailability,
} from '../../data/assessmentApi'
import { scaleCategories, scaleStatusLabels, scaleVersionLabels } from '../../data/assessmentAdmin'
import BaseIcon from '../../components/BaseIcon.vue'
import ScaleVersionEditor from '../../components/ScaleVersionEditor.vue'
import AssessmentStatistics from './AssessmentStatistics.vue'
import './AssessmentAdminPage.css'

const tab = ref('catalog')
const query = ref('')
const category = ref('ALL')
const status = ref('ALL')
const selectedScaleId = ref(data.scales[0]?.id || '')
const selectedVersionId = ref('')
const form = ref(null)
const formId = ref(null)
const error = ref('')
const notice = ref('')
const busy = ref(false)

onMounted(async () => {
  try {
    await loadCatalog()
    selectedScaleId.value = data.scales[0]?.id || ''
  } catch (exception) {
    error.value = exception.message
  }
})
watch(selectedScaleId, (id) =>
  loadScaleLogs(id).catch((exception) => {
    error.value = exception.message
  }),
)

const rows = computed(() =>
  data.scales.filter(
    (item) =>
      `${item.title} ${item.code}`.toLowerCase().includes(query.value.trim().toLowerCase()) &&
      (category.value === 'ALL' || item.category === category.value) &&
      (status.value === 'ALL' || item.status === status.value),
  ),
)
const selectedScale = computed(() => data.scales.find((item) => item.id === selectedScaleId.value))
const versions = computed(() =>
  data.scaleVersions
    .filter((item) => item.scaleId === selectedScaleId.value)
    .slice()
    .sort((a, b) => b.versionNumber - a.versionNumber),
)
const selectedVersion = computed(() =>
  versions.value.find((item) => item.id === selectedVersionId.value),
)
const counts = computed(() => [
  { label: '量表总数', value: data.scales.length, icon: 'clipboard', tone: 'blue' },
  {
    label: '已发布量表',
    value: data.scales.filter((item) => item.status === 'PUBLISHED').length,
    icon: 'activity',
    tone: 'teal',
  },
  {
    label: '待完善量表',
    value: data.scales.filter((item) => item.status === 'DRAFT').length,
    icon: 'book',
    tone: 'amber',
  },
  { label: '量表版本', value: data.scaleVersions.length, icon: 'calendar', tone: 'purple' },
])
const logs = computed(() =>
  data.assessmentAudit.filter((item) => item.scaleId === selectedScaleId.value).slice(0, 10),
)
watch(
  versions,
  (items) => {
    if (!items.some((item) => item.id === selectedVersionId.value))
      selectedVersionId.value = items[0]?.id || ''
  },
  { immediate: true },
)

function openForm(scale = null) {
  formId.value = scale?.id || null
  form.value = {
    code: scale?.code || '',
    title: scale?.title || '',
    category: scale?.category || '情绪',
    description: scale?.description || '',
    timeEstimate: scale?.timeEstimate || '',
  }
  error.value = ''
}
async function submitForm() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const scale = await saveScale(form.value, formId.value)
    selectedScaleId.value = scale.id
    form.value = null
    notice.value = '量表资料已保存'
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
  }
}
function openVersion(scale) {
  selectedScaleId.value = scale.id
  selectedVersionId.value = ''
  error.value = ''
  tab.value = 'versions'
}
async function editQuestions(scale) {
  if (busy.value) return
  openVersion(scale)
  const draft = versions.value.find(item => item.status === 'DRAFT')
  if (draft) {
    selectedVersionId.value = draft.id
    return
  }
  busy.value = true
  try {
    await newVersion()
  } finally {
    busy.value = false
  }
}

function switchTab(key) {
  tab.value = key
  error.value = ''
  notice.value = ''
}
async function newVersion() {
  error.value = ''
  try {
    selectedVersionId.value = (await createVersionDraft(selectedScaleId.value)).id
    notice.value = '已打开版本草稿'
  } catch (err) {
    error.value = err.message
  }
}
async function availability(scale) {
  error.value = ''
  try {
    const active = scale.status === 'OFFLINE'
    const reason = active ? null : window.prompt('请输入量表下架原因')
    if (!active && !reason?.trim()) return
    await setScaleAvailability(scale.id, active, reason)
    notice.value = active ? '量表已上架' : '量表已下架'
  } catch (err) {
    error.value = err.message
  }
}
</script>

<template>
  <div class="assessment-admin">
    <div class="page-head">
      <div>
        <h1>心理测评管理</h1>
        <p>管理量表、题库和发布版本，查看全校测评汇总。</p>
      </div>
      <button class="primary" @click="openForm()">＋ 新增量表</button>
    </div>
    <div class="assessment-admin-kpis">
      <article
        v-for="item in counts"
        :key="item.label"
        :class="['assessment-admin-kpi', item.tone]"
      >
        <span><BaseIcon :name="item.icon" :size="24" /></span>
        <div>
          <p>{{ item.label }}</p>
          <strong>{{ item.value }}</strong>
        </div>
      </article>
    </div>
    <div class="assessment-admin-tabs">
      <button
        v-for="item in [
          { key: 'catalog', label: '量表管理', icon: 'clipboard' },
          { key: 'versions', label: '题库与评分规则', icon: 'book' },
          { key: 'statistics', label: '测评统计', icon: 'activity' },
        ]"
        :key="item.key"
        :class="{ current: tab === item.key }"
        @click="switchTab(item.key)"
      >
        <BaseIcon :name="item.icon" />{{ item.label }}
      </button>
    </div>
    <div v-if="notice" class="assessment-admin-notice" role="status">
      ✓ {{ notice }}<button aria-label="关闭提示" @click="notice = ''">×</button>
    </div>
    <p v-if="error && !form" class="assessment-admin-error" role="alert">{{ error }}</p>
    <template v-if="tab === 'catalog'">
      <div class="assessment-admin-toolbar">
        <div class="search-box">
          <input v-model="query" placeholder="搜索量表名称或编号" aria-label="搜索量表" />
        </div>
        <select v-model="category" aria-label="量表分类">
          <option value="ALL">全部分类</option>
          <option v-for="item in scaleCategories" :key="item">{{ item }}</option></select
        ><select v-model="status" aria-label="量表状态">
          <option value="ALL">全部状态</option>
          <option v-for="(label, key) in scaleStatusLabels" :key="key" :value="key">
            {{ label }}
          </option></select
        ><span>共 {{ rows.length }} 个量表</span>
      </div>
      <div class="assessment-scale-grid">
        <article
          v-for="scale in rows"
          :key="scale.id"
          class="assessment-scale-card"
          :style="{ '--scale-color': scale.color || '#6586c7' }"
        >
          <header>
            <span class="assessment-scale-icon">{{ scale.icon || '📋' }}</span><span
              :class="['assessment-status', scale.status.toLowerCase()]"
              >{{ scaleStatusLabels[scale.status] }}</span
            >
          </header>
          <small>{{ scale.code }} · {{ scale.category }}</small>
          <h2>{{ scale.title }}</h2>
          <p>{{ scale.description || '暂无量表介绍' }}</p>
          <div class="assessment-scale-meta">
            <span><BaseIcon name="book" :size="16" /> {{ scale.questionCount || 0 }} 题</span
            ><span>{{
              scale.currentVersionId
                ? `V${data.scaleVersions.find((item) => item.id === scale.currentVersionId)?.versionNumber || 1}`
                : '待配置题库'
            }}</span
            ><span>{{ scale.timeEstimate || '—' }}</span>
          </div>
          <footer>
            <button class="text-button" @click="openVersion(scale)">查看版本</button
            ><button class="secondary" @click="openForm(scale)">编辑资料</button
            ><button class="primary" :disabled="busy" @click="editQuestions(scale)">
              {{ scale.status === 'DRAFT' ? '配置并发布' : '修订题目' }}
            </button
            ><button v-if="scale.currentVersionId" class="secondary" @click="availability(scale)">
              {{ scale.status === 'OFFLINE' ? '上架' : '下架' }}
            </button>
          </footer>
        </article>
      </div>
      <div v-if="!rows.length" class="assessment-admin-empty">没有符合条件的量表</div>
    </template>
    <div v-else-if="tab === 'versions'" class="assessment-versions-layout">
      <aside class="assessment-admin-panel assessment-version-sidebar">
        <label
          >选择量表<select v-model="selectedScaleId">
            <option v-for="item in data.scales" :key="item.id" :value="item.id">
              {{ item.title }}
            </option>
          </select></label
        >
        <div v-if="selectedScale" class="assessment-version-meta">
          <strong>{{ selectedScale.title }}</strong><span
            class="assessment-status"
            :class="selectedScale.status.toLowerCase()"
            >{{ scaleStatusLabels[selectedScale.status] }}</span
          >
          <p>{{ selectedScale.description }}</p>
        </div>
        <button class="primary" :disabled="!selectedScale" @click="newVersion">
          ＋ 创建版本草稿
        </button>
        <h3>版本记录</h3>
        <button
          v-for="version in versions"
          :key="version.id"
          :class="['assessment-version-button', { active: selectedVersionId === version.id }]"
          @click="selectedVersionId = version.id"
        >
          <span
            ><strong>版本 V{{ version.versionNumber }}</strong
            ><small>{{ version.questions.length }} 道题目</small></span
          ><span>{{ scaleVersionLabels[version.status] }}</span>
        </button>
        <p v-if="!versions.length" class="assessment-admin-empty">尚未配置版本</p>
        <h3 v-if="logs.length">操作记录</h3>
        <div v-for="log in logs" :key="log.id" class="assessment-audit">
          <strong>{{ log.action }}</strong><small
            >{{ log.actor }} · {{ new Date(log.createdAt).toLocaleString('zh-CN') }}</small
          >
        </div>
      </aside>
      <section class="assessment-admin-panel">
        <ScaleVersionEditor
          v-if="selectedVersion && selectedScale"
          :key="selectedVersion.id"
          :version="selectedVersion"
          :title="selectedScale.title"
          @saved="notice = $event"
        />
        <div v-else class="assessment-admin-empty">
          <BaseIcon name="book" :size="34" />
          <h3>选择或创建量表版本</h3>
          <p>配置题目、选项以及对应的评分规则。</p>
          <button class="primary" :disabled="!selectedScale" @click="newVersion">创建草稿</button>
        </div>
      </section>
    </div>
    <AssessmentStatistics v-else />
    <div v-if="form" class="assessment-form-overlay" @click.self="form = null">
      <form class="assessment-form" @submit.prevent="submitForm">
        <header>
          <h2>{{ formId ? '编辑量表' : '新增量表' }}</h2>
          <button type="button" class="secondary" @click="form = null">关闭</button>
        </header>
        <label
          >量表编码<input
            v-model="form.code"
            :disabled="!!formId"
            placeholder="例如 CUSTOM-01"
            required /></label
        ><label>量表名称<input v-model="form.title" placeholder="填写量表名称" required /></label>
        <div class="assessment-form-row">
          <label
            >分类<select v-model="form.category">
              <option v-for="item in scaleCategories" :key="item">{{ item }}</option>
            </select></label
          ><label>预计耗时<input v-model="form.timeEstimate" placeholder="例如 3–5 分钟" /></label>
        </div>
        <label
          >量表介绍<textarea
            v-model="form.description"
            rows="4"
            placeholder="用途、适用对象和简介"
          ></textarea>
        </label>
        <p v-if="error" class="assessment-admin-error">{{ error }}</p>
        <footer>
          <button type="button" class="secondary" @click="form = null">取消</button
          ><button type="submit" class="primary">保存量表</button>
        </footer>
      </form>
    </div>
  </div>
</template>
