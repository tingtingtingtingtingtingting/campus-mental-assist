# 目录重构计划（方案C）

## 目标
1. 保留原有目录名（mine, post, test, consult）
2. 规范化命名：treeHole → tree-hole
3. 从 post 中独立出 ai-consult 目录
4. 清理临时目录
5. 确保所有功能正常运行

## 第一阶段：目录重命名和移动

### 1.1 重命名 treeHole → tree-hole
**影响的文件路径：**
- pages/treeHole/home/ → pages/tree-hole/home/
- pages/treeHole/publish/ → pages/tree-hole/publish/
- pages/treeHole/holeDetail/ → pages/tree-hole/holeDetail/
- pages/treeHole/reply/ → pages/tree-hole/reply/

**需要更新的引用：**
- app.json tabBar: pages/treeHole/home/home → pages/tree-hole/home/home
- pages/post/home/home.js: '/pages/treeHole/home/home'
- pages/mine/records/history/history.js: '/pages/treeHole/holeDetail/holeDetail'
- pages/mine/records/history/history.js: '/pages/treeHole/publish/publish'

### 1.2 独立 ai-consult 目录
**移动：**
- pages/post/aiConsultation/ → pages/ai-consult/home/

**需要更新的引用：**
- app.json tabBar: pages/post/aiConsultation/aiConsultation → pages/ai-consult/home/home
- pages/post/home/home.js: '/pages/post/aiConsultation/aiConsultation'
- pages/mine/home/home.wxml: '/pages/post/aiConsultation/aiConsultation'

### 1.3 保持不变的目录
- pages/mine/ ✓
- pages/post/ ✓（但移除 aiConsultation）
- pages/test/ ✓
- pages/consult/ ✓
- pages/login/ ✓
- pages/extra/ ✓（暂时保留，待确认）

## 第二阶段：清理临时目录

### 2.1 删除以下目录（需确认）
- _docx_tmp/
- _func_list_extract/
- .trae/
- seed/ （建议迁移到 docs/seed-data/）

### 2.2 整理 product_document/
- 已删除的文件在 git 中已标记删除
- 保留有用的产品文档

## 第三阶段：更新配置文件

### 3.1 app.json
```json
{
  "pages": [
    "pages/post/home/home",
    "pages/test/entry/ceping/ceping",
    "pages/login/login",
    "pages/consult/consult",
    "pages/consult/presentation/consultant-presentation",
    "pages/extra/course-love/course_love",
    "pages/mine/home/home",
    "pages/extra/game/game",
    "pages/extra/community/community",
    "pages/test/entry/zaixiancepin/zaixiancepin",
    "pages/tree-hole/home/home",           // 改
    "pages/test/home/home",
    "pages/test/history/history",
    "pages/post/postArticle/postArticle",
    "pages/test/conclusion/conclusion",
    "pages/tree-hole/publish/publish",      // 改
    "pages/tree-hole/holeDetail/holeDetail", // 改
    "pages/tree-hole/reply/reply",          // 改
    "pages/test/test-try/test-try",
    "pages/post/postArticleDetail/postArticleDetail",
    "pages/ai-consult/home/home",           // 改
    "pages/post/postKnowledgeDetail/postKnowledgeDetail",
    "pages/post/postKnowledge/postKnowledge",
    "pages/post/postCure/postCure",
    "pages/post/postCureDetail/postCureDetail",
    "pages/mine/about/about",
    "pages/mine/advance/advance",
    "pages/mine/active-stats/active-stats",
    "pages/mine/member/member",
    "pages/consult/my-bookings/my-bookings",
    "pages/post/topics/topics",
    "pages/mine/records/collect/collect",
    "pages/mine/records/history/history",
    "pages/post/uploadMarkdown/uploadMarkdown"
  ],
  "tabBar": {
    "list": [
      {
        "pagePath": "pages/post/home/home",
        "text": "驿站"
      },
      {
        "pagePath": "pages/ai-consult/home/home",  // 改
        "text": "AI咨询"
      },
      {
        "pagePath": "pages/tree-hole/home/home",   // 改
        "text": "树洞"
      },
      {
        "pagePath": "pages/mine/home/home",
        "text": "我的"
      }
    ]
  }
}
```

## 第四阶段：验证

### 4.1 检查所有页面能否正常导航
- 测试 tabBar 切换
- 测试页面跳转
- 测试云函数调用

### 4.2 检查路径引用
```bash
# 检查是否还有旧路径
grep -r "pages/treeHole" miniprogram/
grep -r "pages/post/aiConsultation" miniprogram/
```

## 风险评估
- 🟢 低风险：目录重命名（可回退）
- 🟡 中风险：页面移动需同步更新所有引用
- 🔴 高风险：删除临时目录前需确认无重要数据

## 回滚方案
1. Git 回退：git checkout .
2. 保留原目录备份（重命名为 .bak）
