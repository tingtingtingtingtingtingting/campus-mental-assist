const auth = require("./auth");
const content = require("./content");

const emergencyStates = {
  WAITING_ACK: "待接收",
  IN_PROGRESS: "处理中",
  TRANSFERRED: "已移交",
  CLOSED: "已结束",
};
const feedbackStates = {
  PENDING: "待处理",
  PROCESSING: "处理中",
  RESOLVED: "已处理",
};
const types = {
  BOOKING: "咨询预约",
  RESCHEDULE: "改约",
  EMERGENCY: "紧急求助",
  FOLLOW_UP: "咨询随访",
  FEEDBACK: "问题反馈",
  TREE_REPLY: "树洞回复",
  ASSESSMENT_REMINDER: "测评提醒",
  MOOD_REMINDER: "情绪填报提醒",
};
const preferenceFields = [
  { key: "bookingEnabled", label: "咨询预约通知" },
  { key: "followUpEnabled", label: "咨询随访通知" },
  { key: "feedbackEnabled", label: "问题反馈通知" },
  { key: "treeReplyEnabled", label: "树洞回复通知" },
  { key: "assessmentReminderEnabled", label: "测评提醒" },
  { key: "moodReminderEnabled", label: "情绪填报提醒" },
];
function time(value) {
  return value
    ? new Date(new Date(value).getTime() + 8 * 3600000)
        .toISOString()
        .slice(0, 16)
        .replace("T", " ")
    : "";
}
function key(prefix) {
  return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2);
}
function send(path, data, idempotencyKey) {
  return auth.request(path, {
    method: "POST",
    data,
    header: { "Idempotency-Key": idempotencyKey },
  });
}
function emergencyView(item) {
  const events = {
    SUBMIT: "已提交求助",
    CLAIM: "学校已接收",
    ACCEPT_TRANSFER: "处理教师已更新",
    CLOSE: "工单已结束",
    ACK_TIMEOUT: "等待接收超过时限",
  };
  return {
    ...item,
    statusText: emergencyStates[item.status],
    createdText: time(item.createdAt),
    notificationText:
      item.notificationStatus === "SENT" ? "已发送站内消息" : "等待发送通知",
    progress: (item.progress || []).map((row) => ({
      ...row,
      label: events[row.action] || emergencyStates[row.toStatus],
      timeText: time(row.createdAt),
    })),
  };
}
function feedbackView(item) {
  const labels = { SUBMIT: "提交反馈", PROCESS: "处理中", RESOLVE: "处理完成" };
  return {
    ...item,
    statusText: feedbackStates[item.status],
    createdText: time(item.createdAt),
    history: (item.history || []).map((row) => ({
      ...row,
      label: labels[row.action] || row.action,
      timeText: time(row.createdAt),
    })),
  };
}
async function contacts() {
  return content.request("/emergency-contact-options");
}
async function emergencies(page = 1) {
  const result = await content.query("/me/emergency-requests", {
    page,
    pageSize: 20,
  });
  return { ...result, items: result.items.map(emergencyView) };
}
async function emergency(id) {
  return emergencyView(await content.request("/me/emergency-requests/" + id));
}
async function submitEmergency(input, requestKey) {
  return emergencyView(await send("/me/emergency-requests", input, requestKey));
}
async function feedback(page = 1) {
  const result = await content.query("/me/feedback", { page, pageSize: 20 });
  return { ...result, items: result.items.map(feedbackView) };
}
async function feedbackDetail(id) {
  return feedbackView(await content.request("/me/feedback/" + id));
}
async function submitFeedback(input, requestKey) {
  return feedbackView(await send("/me/feedback", input, requestKey));
}
async function notifications(page = 1, filters = {}) {
  const result = await content.query("/me/notifications", {
    page,
    pageSize: 20,
    ...filters,
  });
  return {
    ...result,
    items: result.items.map((row) => ({
      ...row,
      typeText: types[row.type] || row.type,
      timeText: time(row.createdAt),
    })),
  };
}
async function unreadCount() {
  return (await content.request("/me/notifications/unread-count")).count;
}
async function read(id) {
  return content.request("/me/notifications/" + id + "/read", "POST");
}
function deleteNotification(id) {
  return content.request("/me/notifications/" + encodeURIComponent(id), "DELETE");
}
async function readAll() {
  return content.request("/me/notifications/read-all", "POST");
}
async function preferences() {
  return content.request("/me/notification-preferences");
}
async function savePreferences(input) {
  return content.request("/me/notification-preferences", "PATCH", input);
}
module.exports = {
  emergencyStates,
  feedbackStates,
  types,
  preferenceFields,
  time,
  key,
  contacts,
  emergencies,
  emergency,
  submitEmergency,
  feedback,
  feedbackDetail,
  submitFeedback,
  notifications,
  unreadCount,
  read,
  readAll,
  deleteNotification,
  preferences,
  savePreferences,
};
