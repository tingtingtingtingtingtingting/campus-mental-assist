const auth = require("../../../utils/auth");
const chat = require("../../../utils/chatApi");
const { key } = require("../../../utils/supportApi");

const greeting = {
  id: "greeting",
  type: "ai",
  content:
    "你好，我是校园 AI 疏导助手。今天有什么想聊的？学习压力、生活烦恼，或者只是想找人说说话，都可以从这里开始。",
  timeText: "",
};

Page({
  data: {
    messages: [greeting],
    inputValue: "",
    session: null,
    sessionSummary: null,
    sessionEnded: false,
    sessionFinishing: false,
    summaryFailed: false,
    failedMessageId: "",
    isLoading: false,
    isTyping: false,
    pollError: "",
    userInfo: null,
    scrollIntoView: "",
    quickQuestions: {
      campus: {
        title: "校园资源",
        questions: ["可以介绍这几个心理咨询老师吗？", "这周五下午哪位老师可以预约？", "有哪些缓解压力的文章？", "有哪些关于睡眠的量表？"],
      },
      stress: {
        title: "💼 压力管理",
        questions: [
          "我最近压力很大，该怎么办？",
          "如何有效缓解学习压力？",
          "考试前很紧张，怎么放松？",
        ],
      },
      emotion: {
        title: "😊 情绪调节",
        questions: [
          "如何缓解焦虑情绪？",
          "心情低落时怎么调整？",
          "总是容易烦躁怎么办？",
        ],
      },
      sleep: {
        title: "😴 睡眠问题",
        questions: [
          "失眠睡不着怎么办？",
          "如何改善睡眠质量？",
          "睡前总是胡思乱想",
        ],
      },
      relationship: {
        title: "👥 人际关系",
        questions: [
          "如何处理人际关系问题？",
          "感觉自己很孤独",
          "不知道怎么表达自己",
        ],
      },
    },
    activeCategory: "campus",
  },

  onShow() {
    const account = auth.getSession();
    this.visible = true;
    if (!account) {
      this.studentId = null;
      this.reset();
      this.setData({ userInfo: null });
      return;
    }
    if (this.studentId !== account.studentId) {
      this.studentId = account.studentId;
      this.draft = null;
      this.reset();
    }
    this.setData({ userInfo: getApp().globalData.userInfo || null });
    this.refresh();
  },

  onHide() {
    this.visible = false;
    this.stopPolling();
  },

  onUnload() {
    this.visible = false;
    this.stopPolling();
  },

  stopPolling() {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
  },

  reset() {
    this.epoch = (this.epoch || 0) + 1;
    this.stopPolling();
    this.draft = null;
    this.setData({
      messages: [greeting],
      session: null,
      sessionSummary: null,
      sessionEnded: false,
      sessionFinishing: false,
      summaryFailed: false,
      inputValue: "",
      isTyping: false,
      failedMessageId: "",
      pollError: "",
    });
  },

  async refresh() {
    if (this.refreshing || !this.visible) return;
    this.refreshing = true;
    this.stopPolling();
    const student = this.studentId;
    const epoch = this.epoch;
    try {
      let session = await chat.active();
      if (!session && this.data.session) {
        const previous = await chat.session(this.data.session.id);
        if (previous.status === "FINISHED") session = previous;
      }
      if (!this.visible || this.studentId !== student || this.epoch !== epoch)
        return;
      if (session) await this.loadSession(session);
      else this.reset();
    } catch (error) {
      this.setData({ pollError: error.message });
    } finally {
      this.refreshing = false;
    }
  },

  async loadSession(session) {
    const student = this.studentId;
    const epoch = this.epoch;
    const page = await chat.messages(session.id);
    if (!this.visible || this.studentId !== student || this.epoch !== epoch)
      return;
    const rows = page.items.map(chat.messageView);
    const pending = rows.find(
      (item) => item.sender === "STUDENT" && item.status === "PROCESSING",
    );
    const failed = rows.find(
      (item) => item.sender === "STUDENT" && item.status === "FAILED",
    );
    const summary = session.summaryId
      ? chat.summaryView(await chat.summary(session.summaryId))
      : null;
    if (!this.visible || this.studentId !== student || this.epoch !== epoch)
      return;
    this.setData({
      session,
      messages: [greeting, ...rows],
      sessionSummary: summary,
      sessionEnded: session.status === "FINISHED",
      sessionFinishing: session.status === "FINISHING",
      summaryFailed: session.summaryProcessingStatus === "FAILED",
      isTyping: Boolean(pending),
      failedMessageId: failed ? failed.id : "",
      pollError: "",
    });
    if (pending) this.pollMessage(session.id, pending.id);
    if (session.status === "FINISHING" && !this.data.summaryFailed)
      this.pollSummary(session.id);
    const latest = rows[rows.length - 1];
    if (latest?.agentCards?.length && !summary) {
      this.setData({ scrollIntoView: "msg-" + rows.length });
    } else {
      this.scrollToBottom();
    }
  },

  schedulePoll(callback, delay = 1800) {
    this.stopPolling();
    if (this.visible) this.pollTimer = setTimeout(callback, delay);
  },

  pollMessage(sessionId, messageId) {
    this.schedulePoll(async () => {
      if (!this.visible || this.data.session?.id !== sessionId) return;
      try {
        const result = await chat.result(sessionId, messageId);
        if (!this.visible || this.data.session?.id !== sessionId) return;
        if (result.status === "PROCESSING") {
          this.setData({ pollError: "" });
          this.pollMessage(sessionId, messageId);
        } else await this.loadSession(await chat.session(sessionId));
      } catch (error) {
        if (this.visible && this.data.session?.id === sessionId) {
          this.setData({ pollError: "暂时无法获取回复进度，正在重新连接" });
          this.pollMessage(sessionId, messageId);
        }
      }
    });
  },

  pollSummary(sessionId) {
    this.schedulePoll(async () => {
      if (!this.visible || this.data.session?.id !== sessionId) return;
      try {
        const session = await chat.session(sessionId);
        if (!this.visible || this.data.session?.id !== sessionId) return;
        if (
          session.status === "FINISHING" &&
          session.summaryProcessingStatus === "PROCESSING"
        ) {
          this.setData({ pollError: "" });
          this.pollSummary(sessionId);
        } else await this.loadSession(session);
      } catch (error) {
        if (this.visible && this.data.session?.id === sessionId) {
          this.setData({ pollError: "暂时无法获取小结进度，正在重新连接" });
          this.pollSummary(sessionId);
        }
      }
    });
  },

  onInputChange(event) {
    this.setData({ inputValue: event.detail.value });
  },

  async sendMessage() {
    const text = this.data.inputValue.trim();
    if (
      !text ||
      this.data.isLoading ||
      this.data.isTyping ||
      this.data.failedMessageId ||
      this.data.sessionFinishing ||
      this.data.sessionEnded ||
      this.refreshing
    )
      return;
    this.setData({ isLoading: true, pollError: "" });
    try {
      const session = this.data.session || (await chat.create());
      this.setData({ session });
      if (
        !this.draft ||
        this.draft.text !== text ||
        this.draft.sessionId !== session.id
      ) {
        this.draft = {
          sessionId: session.id,
          text,
          clientMessageId: key("chat"),
        };
      }
      const result = await chat.send(session.id, {
        clientMessageId: this.draft.clientMessageId,
        modality: "TEXT",
        text,
      });
      this.draft = null;
      this.setData({ inputValue: "" });
      await this.loadSession(await chat.session(session.id));
      if (result.status === "PROCESSING") this.scrollToBottom();
    } catch (error) {
      this.setData({ pollError: error.message });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  async retryMessage() {
    const { session, failedMessageId, isLoading } = this.data;
    if (!session || !failedMessageId || isLoading) return;
    this.setData({ isLoading: true, pollError: "" });
    try {
      await chat.retry(session.id, failedMessageId);
      await this.loadSession(await chat.session(session.id));
    } catch (error) {
      this.setData({ pollError: error.message });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  endSession() {
    const {
      session,
      isLoading,
      isTyping,
      sessionEnded,
      sessionFinishing,
      summaryFailed,
    } = this.data;
    const hint = isLoading ? "正在处理，请稍候"
      : isTyping ? "请等待当前回复完成"
      : !session ? "请先发送一条消息"
      : sessionFinishing && !summaryFailed ? "正在生成对话小结"
      : sessionEnded ? "本次对话已结束" : "";
    if (hint) {
      wx.showToast({ title: hint, icon: "none" });
      return;
    }
    if (summaryFailed) return this.generateSummary();
    wx.showModal({
      title: "结束本次对话？",
      content:
        "结束后会生成一份小结，保存到「我的小结」，可在预约时选择授权给教师。",
      confirmText: "结束对话",
      fail: () => wx.showToast({ title: "确认框打开失败，请重试", icon: "none" }),
      success: ({ confirm }) => {
        if (confirm) this.generateSummary();
      },
    });
  },

  async generateSummary() {
    if (this.data.isLoading || !this.data.session) return;
    this.setData({ isLoading: true, pollError: "" });
    try {
      const latest = await chat.session(this.data.session.id);
      const result = await chat.finish(latest.id, latest.version);
      await this.loadSession(result.session);
    } catch (error) {
      this.setData({ pollError: error.message });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  async startNewSession() {
    if (this.data.isLoading) return;
    this.reset();
    await this.refresh();
  },

  clearChat() {
    if (this.data.sessionEnded || !this.data.session)
      return this.startNewSession();
    if (this.data.isLoading) return;
    wx.showModal({
      title: "清空当前对话？",
      content: "本次会话将结束，且不会生成对话小结。",
      confirmText: "清空",
      success: async ({ confirm }) => {
        if (!confirm) return;
        this.stopPolling();
        this.setData({ isLoading: true });
        try {
          const current = await chat.session(this.data.session.id);
          await chat.discard(current.id, current.version);
          this.reset();
        } catch (error) {
          this.setData({ pollError: error.message });
          await this.refresh();
        } finally {
          this.setData({ isLoading: false });
        }
      },
    });
  },

  openAgentCard(event) {
    const card = event.currentTarget.dataset.card;
    const id = encodeURIComponent(card.id);
    const routes = {
      CONSULT: "/pages/consult/consult",
      TEACHER: "/pages/consult/consult?teacherId=" + id,
      SLOT: "/pages/consult/consult?slotId=" + id + "&teacherId=" + encodeURIComponent(card.teacherId || ""),
      ARTICLE: "/pages/post/postKnowledgeDetail/postKnowledgeDetail?id=" + id,
      SCALE: "/pages/test/test-try/test-try?scaleId=" + id + "&title=" + encodeURIComponent(card.title),
    };
    if (routes[card.kind]) wx.navigateTo({ url: routes[card.kind] });
  },

  goConsult() {
    wx.navigateTo({ url: "/pages/consult/consult" });
  },

  onLongPress(event) {
    const text = event.currentTarget.dataset.content;
    wx.showActionSheet({
      itemList: ["复制消息"],
      success: ({ tapIndex }) => {
        if (tapIndex === 0) wx.setClipboardData({ data: text });
      },
    });
  },

  scrollToBottom() {
    this.setData({
      scrollIntoView: this.data.sessionSummary
        ? "session-summary"
        : "chat-bottom",
    });
  },

  selectQuickQuestion(event) {
    this.setData({ inputValue: event.currentTarget.dataset.question });
    this.sendMessage();
  },

  switchCategory(event) {
    this.setData({ activeCategory: event.currentTarget.dataset.category });
  },

  showHelp() {
    wx.showModal({
      title: "使用帮助",
      content:
        "AI 助手支持连续文本对话，使用云端语言模型生成回复。结束后的小结可在「我的小结」查看，预约时由你选择要授权的小结。请勿在对话中填写学号、姓名、电话号码等个人身份信息。如需专业支持，请使用咨询预约或学校求助入口。",
      showCancel: false,
      confirmText: "知道了",
    });
  },
});
