<script setup>
import './ArticlePage.css'
import { computed, ref, toRaw, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { data, addItem, updateItem } from '../../data/store'
import { session } from '../../data/auth'
import { canReadRecord } from '../../data/permissions'
const route = useRoute(),
  router = useRouter()
const keyword = ref(''),
  status = ref('全部状态'),
  draft = ref({}),
  preview = ref(false),
  commentFilter = ref('全部评论')
const article = computed(() =>
  data.articles.find((x) => x.id === route.params.id && canReadRecord('articles', x)),
)
const rows = computed(() =>
  data.articles.filter(
    (x) =>
      canReadRecord('articles', x) &&
      (!keyword.value || `${x.title}${x.summary}${x.category}`.includes(keyword.value)) &&
      (status.value === '全部状态' || x.status === status.value),
  ),
)
watch(
  () => route.params.id,
  () => {
    draft.value = article.value
      ? structuredClone(toRaw(article.value))
      : {
          title: '',
          summary: '',
          body: '',
          type: '心理文章',
          category: '',
          status: '草稿',
          views: 0,
          likes: 0,
          favorites: 0,
          comments: 0,
        }
    preview.value = false
  },
  { immediate: true },
)
function save(nextStatus) {
  if (!draft.value.title.trim() || !draft.value.summary.trim()) return
  const record = {
    ...draft.value,
    author: article.value?.author || session.user?.name,
    authorId: article.value?.authorId || session.user?.teacherId,
    status: nextStatus || draft.value.status,
    updated: new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }),
  }
  if (article.value) updateItem('articles', article.value.id, record)
  else addItem('articles', { ...record, id: `art_${Date.now()}` })
  router.push('/app/articles')
}
</script>
<template>
  <div class="page-head">
    <div>
      <div class="eyebrow">内容管理</div>
      <h1>文章管理</h1>
      <p>编辑文章与心理知识，查看小程序互动统计。</p>
    </div>
    <button v-if="!route.params.id" class="primary" @click="router.push('/app/articles/new')">
      ＋ 新建文章
    </button>
  </div>
  <template v-if="!route.params.id"
    ><div class="list-panel">
      <div class="list-toolbar">
        <div class="search-box">
          <span>⌕</span><input v-model="keyword" placeholder="搜索文章标题或摘要" />
        </div>
        <select v-model="status">
          <option>全部状态</option>
          <option>草稿</option>
          <option>已发布</option>
          <option>已下架</option></select
        ><span class="result-count">共 {{ rows.length }} 篇</span>
      </div>
      <div class="article-list">
        <article v-for="item in rows" :key="item.id" class="article-row">
          <div class="article-cover">▤</div>
          <div class="article-info">
            <div>
              <span class="badge green">{{ item.type }}</span><span class="badge gray">{{
                item.status
              }}</span>
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.summary }}</p>
            <small
              >{{ item.category }} · {{ item.author || '当前老师' }} · 更新于
              {{ item.updated }}</small
            >
            <div class="article-stats">
              <span>阅读 {{ item.views }}</span
              ><span>点赞 {{ item.likes }}</span
              ><span>收藏 {{ item.favorites }}</span
              ><span>评论 {{ item.comments }}</span>
            </div>
          </div>
          <button class="secondary" @click="router.push(`/app/articles/${item.id}`)">
            编辑与详情 →
          </button>
        </article>
      </div>
    </div></template
  ><template v-else-if="route.params.id === 'new' || article"
    ><button class="back-link" @click="router.push('/app/articles')">← 返回文章列表</button>
    <div v-if="article" class="article-stat-grid">
      <div
        v-for="x in [
          ['阅读', article.views],
          ['点赞', article.likes],
          ['收藏', article.favorites],
          ['评论', article.comments],
        ]"
        :key="x[0]"
      >
        <strong>{{ x[1] }}</strong><span>{{ x[0] }}</span>
      </div>
    </div>
    <div class="detail-grid">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3>{{ preview ? '文章预览' : '文章编辑' }}</h3>
            <p>标题、摘要和正文将用于学生端展示</p>
          </div>
          <button class="secondary" @click="preview = !preview">
            {{ preview ? '返回编辑' : '预览正文' }}
          </button>
        </div>
        <div v-if="preview" class="article-preview">
          <h2>{{ draft.title || '文章标题' }}</h2>
          <p>{{ draft.summary || '文章摘要' }}</p>
          <div>{{ draft.body || '正文内容' }}</div>
        </div>
        <div v-else class="form-grid single">
          <label>文章标题<input v-model="draft.title" placeholder="请输入文章标题" /></label
          ><label
            >文章摘要<textarea v-model="draft.summary" placeholder="概括文章内容"></textarea></label
          ><label
            >类型<select v-model="draft.type">
              <option>心理文章</option>
              <option>心理知识</option>
            </select></label
          ><label>分类<input v-model="draft.category" placeholder="例如：压力管理" /></label
          ><label
            >正文<textarea
              v-model="draft.body"
              class="body-editor"
              placeholder="支持 Markdown 内容"
            ></textarea>
          </label>
        </div>
        <div class="drawer-actions">
          <button class="secondary" @click="save('草稿')">保存草稿</button
          ><button class="primary" @click="save('已发布')">发布文章</button
          ><button
            v-if="article?.status === '已发布'"
            class="danger-button"
            @click="save('已下架')"
          >
            下架文章
          </button>
        </div>
      </section>
      <aside class="panel">
        <h3>评论管理</h3>
        <p class="muted">评论数为全部评论，包含已隐藏评论。</p>
        <select v-model="commentFilter">
          <option>全部评论</option>
          <option>公开</option>
          <option>已隐藏</option>
        </select>
        <div class="detail-empty">{{ article?.comments || 0 }} 条评论 · 评论明细由文章接口提供</div>
      </aside>
    </div></template
  >
  <div v-else class="state-panel">
    <h2>无法查看这篇文章</h2>
    <p>文章不存在，或当前账号没有访问权限。</p>
    <RouterLink class="secondary" to="/app/articles">返回文章列表</RouterLink>
  </div>
</template>
