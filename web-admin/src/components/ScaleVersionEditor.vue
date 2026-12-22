<script setup>
import { computed, ref, watch } from 'vue'
import { scaleVersionLabels, scoreRange, validateVersion } from '../data/assessmentAdmin'
import { publishVersion, saveVersionDraft } from '../data/assessmentApi'
import BaseIcon from './BaseIcon.vue'
import './ScaleVersionEditor.css'

const props = defineProps({
  version: { type: Object, required: true },
  title: { type: String, required: true },
})
const emit = defineEmits(['saved'])
const draft = ref(null)
const error = ref('')
const preview = ref(false)
const saving = ref(false)
const choices = ref({})
const search = ref('')
const matches = computed(() => {
  const key = search.value.trim().toLowerCase()
  return (draft.value?.questions || [])
    .map((question, index) => ({ question, index }))
    .filter(({ question, index }) =>
      [String(index + 1), question.text, question.dimensionCode, ...question.options.map(option => option.label)]
        .some(value => String(value || '').toLowerCase().includes(key)),
    )
})
const editing = computed(() => draft.value?.status === 'DRAFT')
const range = computed(() => scoreRange(draft.value?.questions || []))
const previewResult = computed(() => {
  const questions = draft.value?.questions || []
  const completed = questions.filter((question) => choices.value[question.id] !== undefined).length
  const score = questions.reduce(
    (sum, question) =>
      sum +
      (Number(question.options.find((option) => option.id === choices.value[question.id])?.score) ||
        0),
    0,
  )
  const band = draft.value?.scoringRule.bands.find((item) => score <= Number(item.maxScore))
  return {
    completed,
    score,
    band,
    finished: questions.length > 0 && completed === questions.length,
  }
})

watch(
  () => props.version,
  (value) => {
    draft.value = JSON.parse(JSON.stringify(value))
    error.value = ''
    preview.value = false
  },
  { immediate: true },
)

function uniqueId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
}
function addQuestion() {
  search.value = ''
  draft.value.questions.push({
    id: uniqueId('q'),
    text: '',
    dimensionCode: null,
    options: [
      { id: uniqueId('o'), label: '', score: 0 },
      { id: uniqueId('o'), label: '', score: 1 },
    ],
  })
}
function addOption(question) {
  question.options.push({ id: uniqueId('o'), label: '', score: 0 })
}
function addBand() {
  draft.value.scoringRule.bands.push({
    resultCode: uniqueId('band'),
    maxScore: range.value.maxScore,
    resultLabel: '',
    interpretation: '',
    suggestion: '',
  })
}
async function save(publish = false) {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const result = publish ? await publishVersion(draft.value) : await saveVersionDraft(draft.value)
    draft.value = JSON.parse(JSON.stringify(result))
    emit('saved', publish ? '量表版本已发布' : '草稿已保存')
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}
function openPreview() {
  error.value = ''
  choices.value = {}
  preview.value = true
}
function previewValid() {
  try {
    validateVersion(draft.value)
    return true
  } catch {
    return false
  }
}
</script>

<template>
  <div v-if="draft" class="scale-editor">
    <div class="scale-editor-summary">
      <div>
        <span class="scale-editor-badge"
          >V{{ draft.versionNumber }} · {{ scaleVersionLabels[draft.status] }}</span
        >
        <h2>{{ title }}</h2>
        <p>
          {{ draft.questions.length }} 道题目 · 总分 {{ range.minScore }}–{{ range.maxScore }} ·
          选项分值求和
        </p>
      </div>
      <button class="secondary" @click="openPreview">预览答题</button>
    </div>
    <div class="scale-editor-title">
      <h3>题库设置</h3>
      <button v-if="editing" class="secondary" @click="addQuestion">＋ 添加题目</button>
    </div>
    <label class="search-box">
      <input v-model="search" type="search" aria-label="搜索当前版本题库" placeholder="搜索题号、题干、选项或维度" />
    </label>
    <p v-if="search.trim()" role="status">找到 {{ matches.length }} 道题目</p>
    <div v-if="!draft.questions.length" class="scale-editor-empty">
      还没有题目，添加题目与选项开始配置。
    </div>
    <article v-for="{ question, index } in matches" :key="question.id" class="scale-question">
      <div class="scale-question-head">
        <strong>第 {{ index + 1 }} 题</strong
        ><button v-if="editing" class="scale-remove" @click="draft.questions.splice(index, 1)">
          移除
        </button>
      </div>
      <input
        v-model="question.text"
        :disabled="!editing"
        placeholder="输入题目内容"
        aria-label="题目内容"
      />
      <label class="scale-dimension"
        >维度编码（选填）<input
          v-model="question.dimensionCode"
          :disabled="!editing"
          placeholder="例如 stress"
      /></label>
      <div
        v-for="(option, optionIndex) in question.options"
        :key="option.id"
        class="scale-option-edit"
      >
        <span>{{ String.fromCharCode(65 + optionIndex) }}</span><input
          v-model="option.label"
          :disabled="!editing"
          placeholder="选项内容"
          aria-label="选项内容"
        /><label
          >分值
          <input
            v-model.number="option.score"
            :disabled="!editing"
            type="number"
            step="1"
            aria-label="选项分值" /></label
        ><button
          v-if="editing"
          class="scale-remove"
          :disabled="question.options.length <= 2"
          @click="question.options.splice(optionIndex, 1)"
        >
          移除
        </button>
      </div>
      <button v-if="editing" class="text-button" @click="addOption(question)">＋ 添加选项</button>
    </article>
    <div class="scale-editor-title">
      <div>
        <h3>评分与结果解释</h3>
        <p>按得分上限升序设置各结果区间。</p>
      </div>
      <button v-if="editing" class="secondary" @click="addBand">＋ 添加区间</button>
    </div>
    <div v-if="!draft.scoringRule.bands.length" class="scale-editor-empty">
      请添加得分区间与解释。
    </div>
    <article
      v-for="(band, index) in draft.scoringRule.bands"
      :key="band.resultCode"
      class="scale-band"
    >
      <div class="scale-question-head">
        <strong>结果区间 {{ index + 1 }}</strong
        ><button
          v-if="editing"
          class="scale-remove"
          @click="draft.scoringRule.bands.splice(index, 1)"
        >
          移除
        </button>
      </div>
      <div class="scale-band-fields">
        <label
          >得分上限<input
            v-model.number="band.maxScore"
            :disabled="!editing"
            type="number"
            step="1" /></label
        ><label
          >结果标签<input v-model="band.resultLabel" :disabled="!editing" placeholder="结果名称"
        /></label>
      </div>
      <label
        >结果解释<textarea
          v-model="band.interpretation"
          :disabled="!editing"
          rows="2"
          placeholder="填写该区间的结果解释"
        ></textarea>
      </label>
      <label
        >相关建议<textarea
          v-model="band.suggestion"
          :disabled="!editing"
          rows="2"
          placeholder="填写该区间的建议"
        ></textarea>
      </label>
    </article>
    <div v-if="editing" class="scale-editor-actions">
      <p v-if="error" role="alert">{{ error }}</p>
      <label class="scale-review-reference">
        专业审核依据
        <textarea
          v-model="draft.reviewReference"
          placeholder="填写量表出处、适用范围、计分规则审核记录"
          maxlength="2000"
        />
      </label>
      <button class="secondary" :disabled="saving" @click="save()">保存草稿</button
      ><button class="primary" :disabled="saving" @click="save(true)">发布此版本</button>
    </div>
    <div v-if="preview" class="scale-preview-overlay" @click.self="preview = false">
      <section
        class="scale-preview-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="量表答题预览"
      >
        <header>
          <div>
            <h2>{{ title }}</h2>
            <p>答题预览 · {{ previewResult.completed }}/{{ draft.questions.length }}</p>
          </div>
          <button class="secondary" @click="preview = false">关闭</button>
        </header>
        <div class="scale-preview-body">
          <article v-for="(question, index) in draft.questions" :key="question.id">
            <h3>{{ index + 1 }}. {{ question.text || '未填写题干' }}</h3>
            <button
              v-for="option in question.options"
              :key="option.id"
              :class="{ chosen: choices[question.id] === option.id }"
              @click="choices[question.id] = option.id"
            >
              {{ option.label || '未填写选项' }}
            </button>
          </article>
          <div v-if="previewResult.finished" class="scale-preview-result">
            <BaseIcon name="clipboard" :size="24" />
            <div>
              <strong>预览得分 {{ previewResult.score }}</strong>
              <p v-if="previewValid()">
                {{ previewResult.band?.resultLabel }} · {{ previewResult.band?.interpretation }}
              </p>
              <p v-else>当前评分配置尚不完整。</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
