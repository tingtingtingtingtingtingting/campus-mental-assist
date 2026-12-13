const DEMO_RECORDS = [
  { id: 1, day: '12/07', title: '有些紧张', source: 'ai', sourceText: 'AI 对话', detail: '谈到了期末复习安排', level: 4, barHeight: 128 },
  { id: 2, day: '12/08', title: '相对平稳', source: 'checkin', sourceText: '主动填报', detail: '记录了睡眠和压力状态', level: 2, barHeight: 64 },
  { id: 3, day: '12/09', title: '略感疲惫', source: 'tree', sourceText: '树洞', detail: '发布了一条倾诉', level: 3, barHeight: 96 },
  { id: 4, day: '12/11', title: '有些紧张', source: 'ai', sourceText: 'AI 对话', detail: '聊到了考试前的担忧', level: 4, barHeight: 128 },
  { id: 5, day: '12/13', title: '逐渐放松', source: 'checkin', sourceText: '主动填报', detail: '记录了今天的感受', level: 2, barHeight: 64 }
]

const DAYS = ['12/07', '12/08', '12/09', '12/10', '12/11', '12/12', '12/13']

Page({
  data: {
    source: 'all',
    chartDays: [],
    visibleRecords: [],
    recordCount: DEMO_RECORDS.length
  },

  onLoad() {
    this.updateView()
  },

  setSource(e) {
    this.setData({ source: e.currentTarget.dataset.source })
    this.updateView()
  },

  updateView() {
    const source = this.data.source
    const records = source === 'all' ? DEMO_RECORDS : DEMO_RECORDS.filter(item => item.source === source)
    const chartDays = DAYS.map(day => {
      const record = records.find(item => item.day === day)
      return { day, hasData: !!record, barHeight: record ? record.barHeight : 0, level: record ? record.level : 0 }
    })
    this.setData({ chartDays, visibleRecords: records.slice().reverse(), recordCount: records.length })
  },

  goChat() {
    wx.switchTab({ url: '/pages/ai-consult/home/home' })
  },

  goConsult() {
    wx.navigateTo({ url: '/pages/consult/consult' })
  }
})
