const content = require("./content");
const { time } = require("./supportApi");

const root = "/me/ai-sessions";
const sessionPath = (id) => root + "/" + encodeURIComponent(id);

const errors = {
  MODEL_NOT_CONFIGURED: "AI 服务尚未配置，请稍后重试",
  MODEL_AUTH_FAILED: "AI 服务暂时无法鉴权，请稍后重试",
  MODEL_BALANCE_REQUIRED: "AI 服务暂时不可用，请稍后重试",
  MODEL_RATE_LIMITED: "AI 服务繁忙，请稍后重试",
  MODEL_REQUEST_REJECTED: "AI 服务暂时无法处理，请稍后重试",
  MODEL_INCOMPLETE_REPLY: "AI 回复不完整，请重试",
  MODEL_INVALID_SUMMARY: "小结生成失败，请重试",
};

const cardStyles = {
  TEACHER: { label: "咨询师", action: "查看排班", icon: "people" },
  SLOT: { label: "线下咨询", action: "去预约", icon: "calendar" },
  CONSULT: { label: "线下咨询", action: "查看排班", icon: "calendar" },
  ARTICLE: { label: "心理百科", action: "阅读", icon: "read" },
  SCALE: { label: "心理测评", action: "查看", icon: "form" },
};

function messageView(item) {
  const agentCards = (item.agentCards || [])
    .filter((card) => cardStyles[card.kind])
    .map((card) => ({ ...card, ...cardStyles[card.kind] }));
  return {
    ...item,
    agentCards,
    type: item.sender === "STUDENT" ? "user" : "ai",
    content: item.text,
    parts: item.sender === "ASSISTANT"
      ? item.text.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) => ({
        bold: index % 2 === 1,
        text: index % 2 === 1 ? part.slice(2, -2) : part,
      }))
      : null,
    timeText: time(item.createdAt),
    errorText: errors[item.errorCode] || "回复生成失败，请重试",
  };
}

function summaryView(item) {
  return {
    ...item,
    dateText: time(item.createdAt),
    count: item.messageCount,
    labels: item.emotionLabels || [],
  };
}

const active = () => content.request(root + "/active");
const create = () => content.request(root, "POST");
const session = (id) => content.request(sessionPath(id));
const messages = (id) =>
  content.query(sessionPath(id) + "/messages", { page: 1, pageSize: 100 });
const send = (id, input) =>
  content.request(sessionPath(id) + "/messages", "POST", input);
const result = (id, messageId) =>
  content.request(
    sessionPath(id) + "/messages/" + encodeURIComponent(messageId),
  );
const retry = (id, messageId) =>
  content.request(
    sessionPath(id) + "/messages/" + encodeURIComponent(messageId) + "/retry",
    "POST",
  );
const finish = (id, version) =>
  content.request(sessionPath(id) + "/finish", "POST", { version });
const discard = (id, version) =>
  content.request(sessionPath(id) + "/discard", "POST", { version });
const summary = (id) =>
  content.request("/me/ai-summaries/" + encodeURIComponent(id));
const summaryPage = (page = 1, pageSize = 20) =>
  content.query("/me/ai-summaries", { page, pageSize });

module.exports = {
  active,
  create,
  session,
  messages,
  send,
  result,
  retry,
  finish,
  discard,
  summary,
  summaryPage,
  messageView,
  summaryView,
  errors,
};
