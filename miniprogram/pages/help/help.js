const { callCloud } = require('../../services/cloud')
const OPTIONS = [
  { key: 'bullying', label: '有人欺负我', level: 'orange' },
  { key: 'family', label: '我在家里遇到了问题', level: 'orange' },
  { key: 'medical', label: '我身体不舒服', level: 'yellow' },
  { key: 'distress', label: '我心里特别难受', level: 'orange' },
  { key: 'talk_teacher', label: '我想找老师聊聊', level: 'yellow' },
  { key: 'other', label: '其他事情', level: 'yellow' },
]
Page({
  data: { options: OPTIONS, selected: '', detail: '', submitting: false, submitted: false, errorMessage: '' },
  choose(event) { this.setData({ selected: event.currentTarget.dataset.key, errorMessage: '' }) },
  onDetail(event) { this.setData({ detail: event.detail.value }) },
  tellXiaoxing() { wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/chat/chat' }) }) },
  async submit() {
    if (!this.data.selected || this.data.submitting) { if (!this.data.selected) this.setData({ errorMessage: '请选择最接近的一项。' }); return }
    this.setData({ submitting: true, errorMessage: '' })
    try {
      await callCloud('alertService', { action: 'createHelpRequest', category: this.data.selected, detail: this.data.detail })
      this.setData({ submitted: true })
    } catch (error) { this.setData({ errorMessage: error.message }) }
    finally { this.setData({ submitting: false }) }
  },
})
