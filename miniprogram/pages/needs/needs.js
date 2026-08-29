const { callCloud } = require('../../services/cloud')

const OPTIONS = {
  material: [
    { key: 'books', label: '书籍读物' },
    { key: 'school_supplies', label: '学习用品' },
    { key: 'clothing', label: '衣物生活' },
    { key: 'digital', label: '数码设备' },
    { key: 'sports', label: '体育用品' },
    { key: 'other', label: '其他物资' },
  ],
  teaching: [
    { key: 'chinese', label: '语文阅读' },
    { key: 'math', label: '数学学习' },
    { key: 'english', label: '英语学习' },
    { key: 'science', label: '科学课程' },
    { key: 'arts', label: '艺术音乐' },
    { key: 'sports', label: '体育课程' },
    { key: 'safety', label: '安全教育' },
    { key: 'mental_health', label: '成长陪伴' },
    { key: 'other', label: '其他课程' },
  ],
}

Page({
  data: {
    kind: 'material',
    options: OPTIONS.material,
    categoryIndex: 0,
    detail: '',
    priority: 2,
    submitting: false,
    loading: true,
    items: [],
    errorMessage: '',
  },

  onLoad() {
    this.loadMine()
  },

  async loadMine() {
    try {
      const items = await callCloud('needService', { action: 'listMine' })
      this.setData({ items: items || [] })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  chooseKind(event) {
    const kind = event.currentTarget.dataset.kind
    this.setData({ kind, options: OPTIONS[kind], categoryIndex: 0, errorMessage: '' })
  },

  chooseCategory(event) {
    this.setData({ categoryIndex: Number(event.detail.value), errorMessage: '' })
  },

  choosePriority(event) {
    this.setData({ priority: Number(event.currentTarget.dataset.value), errorMessage: '' })
  },

  onDetailInput(event) {
    this.setData({ detail: event.detail.value, errorMessage: '' })
  },

  async submit() {
    if (this.data.submitting) return
    const detail = this.data.detail.trim()
    if (detail.length < 2) {
      this.setData({ errorMessage: '请简单说说你真正需要什么。' })
      return
    }
    this.setData({ submitting: true, errorMessage: '' })
    try {
      await callCloud('needService', {
        action: 'submit',
        need: {
          kind: this.data.kind,
          category: this.data.options[this.data.categoryIndex].key,
          detail,
          priority: this.data.priority,
        },
      })
      this.setData({ detail: '' })
      await this.loadMine()
      wx.showToast({ title: '已收到', icon: 'success' })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ submitting: false })
    }
  },
})
