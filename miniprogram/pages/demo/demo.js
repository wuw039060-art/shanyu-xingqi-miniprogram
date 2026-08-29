const BASE_STEPS = [
  { role: 'chat', title: '先认识小星', copy: '预置了一段安全对话。你也可以现场补一句，自己的话会立即出现。' },
  { role: 'growth', title: '看看成长地图', copy: '重要的小进步、喜欢和心愿，会整理成学生自己可见的成长星图。' },
  { role: 'family', title: '家人会收到什么', copy: '成长信由孩子确认后才分享，不包含高风险内容。' },
  { role: 'help', title: '现场发出一次求助', copy: '点击后只改变当前演示会话，不会写入真实学生数据。' },
  { role: 'teacher', title: '关爱端会看到什么', copy: '老师只看必要摘要与处理状态，不会看到聊天原文。' },
  { role: 'admin', title: '这些声音最后去了哪里', copy: '匿名心愿汇总成可对接的物资、课程与活动信号。' },
]
const { createDemoReply } = require('../../utils/demo-experience')
const HELP_OPTIONS = {
  bullying: { category: 'bullying', label: '有人欺负我', level: 'orange', levelText: '橙色重点', summary: '学生主动表示遇到同伴欺负，希望老师尽快私下了解情况。' },
  family: { category: 'family', label: '我在家里遇到了问题', level: 'orange', levelText: '橙色重点', summary: '学生主动表示家庭环境让自己感到困扰，希望老师尽快关心。' },
  talk_teacher: { category: 'talk_teacher', label: '我想找老师聊聊', level: 'yellow', levelText: '黄色观察', summary: '学生主动希望找老师聊一聊，请在合适时间给予回应。' },
  distress: { category: 'distress', label: '我心里特别难受', level: 'orange', levelText: '橙色重点', summary: '学生主动表示目前心里特别难受，希望老师尽快关心。' },
}
function sessionId() { return `demo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}` }
function baseline() { const id = sessionId(); return { demoSessionId: id, demoCode: id.slice(-6), step: 0, steps: BASE_STEPS, current: BASE_STEPS[0], input: '', helpCreated: false, selectedHelp: HELP_OPTIONS.talk_teacher, demoCareStatus: 'pending', showCareTimeline: false, messages: [{ role: 'student', text: '今天体育课我第一次投进了球。' }, { role: 'ai', text: '太棒了！第一次投进时，你心里是不是像亮起了一颗星？' }] } }
Page({
  data: baseline(),
  onLoad() { this.setData(baseline()) },
  onInput(event) { this.setData({ input: event.detail.value }) },
  fillExample() { this.setData({ input: '我今天也主动和新同学说话了。' }) },
  sendDemo() { const value = this.data.input.trim(); if (!value) return; this.setData({ messages: [...this.data.messages, { role: 'student', text: value }, { role: 'ai', text: createDemoReply(value) }], input: '' }) },
  selectDemoHelp(event) {
    const selectedHelp = HELP_OPTIONS[event.currentTarget.dataset.category]
    if (!selectedHelp) return
    this.setData({ selectedHelp, helpCreated: true, demoCareStatus: 'pending', showCareTimeline: false })
    wx.showToast({ title: '演示关爱事项已生成', icon: 'success' })
  },
  startDemoCare() { this.setData({ demoCareStatus: 'in_progress', showCareTimeline: true }); wx.showToast({ title: '已开始跟进', icon: 'success' }) },
  openDemoCare() { this.setData({ showCareTimeline: !this.data.showCareTimeline }) },
  next() { const step = this.data.step + 1; if (step >= BASE_STEPS.length) { wx.showToast({ title: '体验完成，正在返回登录', icon: 'none' }); setTimeout(() => wx.reLaunch({ url: '/pages/login/login' }), 500); return } this.setData({ step, current: BASE_STEPS[step] }) },
  reset() { this.setData(baseline()) },
})
