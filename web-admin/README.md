# 晴语小筑 Web 工作台

Vue 3 + Vite 实现的教师与管理员工作台。页面依据 `product_document/Web端功能需求.md` v1.6，学生端位于同级 `mini-program/`。

## 本地运行

```sh
npm install
npm run dev
```

当前项目使用本地账号与数据，以便在 Java 服务完成前查看和操作完整页面。登录账号写在开发文档中，不在页面上展示：

| 账号 | 密码 | 权限 |
| --- | --- | --- |
| `teacher` | `123456` | 本人咨询资料与文章、全校情绪、AI Agent |
| `admin` | `123456` | 问题反馈、AI Agent、个人设置、学生管理、教师管理 |

这是页面开发用的本地认证，不具备服务端安全性，不能作为正式部署的登录方式。页面操作保存在浏览器 `localStorage`；它们不会同步到小程序，也不会发送真实通知。后续接入 Java API 时移除本地账号和数据持久化。

## 结构

- `src/views/AppShell.vue`：分组导航与页面容器；`src/data/navigation.js` 定义双角色菜单，`src/data/permissions.js` 统一页面及记录访问规则。
- `src/views/pages/AdminSectionPage.vue`：管理员反馈、学生与教师管理页面框架。
- `src/views/pages/ConsultationPage.vue`：预约工单、学生档案、咨询与随访的统一入口。
- `src/views/pages/EmotionPage.vue`、`src/components/EmotionTimeline.vue`：全校学生情绪列表、多来源时间轴、日历和单日明细。
- `src/views/pages/DashboardPage.vue`：工作台待办与学生情绪入口。
- `src/views/pages/SchedulePage.vue`：月、周、日时段与发布表单。
- `src/views/pages/ArticlePage.vue`：文章列表、互动统计、编辑、预览和发布。
- `src/views/pages/CollectionPage.vue`：预约、学生档案、紧急求助、随访、反馈及账号管理。
- `src/data/fixtures.js`、`src/data/emotions.js`：集中维护本地数据；`src/data/store.js` 管理页面修改。
- `src/assets/main.css`：公共样式；`src/views/AppShell.css` 管理工作台框架，各页面旁的同名 CSS 文件维护该模块的样式。

## 后端对接重点

统一对象与接口以学生端的 `mini-program/小程序端后端接口设计.md` 和最终 Java API 为准。先替换登录、令牌和角色校验，再按业务域替换本地数据层。心理教师可查看全校学生逐人情绪趋势；咨询资料和文章分别按负责教师与作者过滤。管理员仅访问反馈、账号管理、Agent 和个人设置。服务端必须核验身份并记录访问日志。`studentId` 必须由服务端关联，缺失日期保持 `null`。预约附件仍只显示本次被学生明确选择的快照。主动求助接单、通知和账号操作须由服务端校验权限并留痕。

## 检查

```sh
npm run build
npm run test:unit -- --run
```
