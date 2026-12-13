# 学生端小程序

## 目录

| 路径 | 用途 |
| --- | --- |
| `pages/post/` | 首页、文章与心理知识 |
| `pages/test/` | 心理测评与记录 |
| `pages/tree-hole/` | 树洞发布、浏览与回复，包含录音功能 |
| `pages/ai-consult/` | AI 文字对话 |
| `pages/consult/` | 咨询预约与预约记录 |
| `pages/mine/` | 个人中心、情绪填报与个人记录 |
| `components/`、`colorui/`、`towxml/` | 页面组件、样式与 Markdown 渲染 |
| `utils/` | 当前使用的用户资料、埋点、分页与树洞选项工具 |

## 当前依赖与迁移顺序

小程序目前仍依赖微信云开发。`app.js` 初始化云环境，多个页面直接调用 `wx.cloud.database()`、`wx.cloud.callFunction()` 或云存储。`config/env.js` 因此仍需保留。

接入 Java 后端时，先建立统一的 HTTPS 请求与身份管理模块，再按功能替换页面的数据调用；录音及图片上传也需改接新的文件接口。所有页面完成联调后，才能移除云环境配置与云开发初始化。`towxml/` 当前仍用于文章 Markdown 展示。

本轮只清理了未引用的模板、演示页面、工具文件和图片，没有替换业务接口。
