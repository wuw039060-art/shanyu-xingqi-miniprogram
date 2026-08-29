const { callCloud } = require('../../services/cloud')

const typeLabels = {
  interest: '兴趣爱好',
  preference: '习惯偏好',
  person: '重要的人',
  family: '家庭生活',
  event: '重要的事',
  goal: '目标期待',
  concern: '持续困扰',
  explicit: '请小星记住',
}

Page({
  data: {
    memories: [],
    loading: true,
    deletingId: '',
    errorMessage: '',
  },

  onShow() {
    this.loadMemories()
  },

  async loadMemories() {
    this.setData({ loading: true, errorMessage: '' })
    try {
      const memories = await callCloud('memoryService', { action: 'listMemories' })
      this.setData({
        memories: (memories || []).map((memory) => ({
          ...memory,
          typeLabel: typeLabels[memory.type] || '长期记忆',
        })),
      })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  requestDelete(event) {
    const memoryId = event.currentTarget.dataset.id
    wx.showModal({
      title: '删除这条记忆？',
      content: '删除后，小星之后聊天时不再使用它。',
      confirmText: '删除',
      confirmColor: '#B64B4B',
      success: (result) => {
        if (result.confirm) this.deleteMemory(memoryId)
      },
    })
  },

  async deleteMemory(memoryId) {
    if (this.data.deletingId) return
    this.setData({ deletingId: memoryId, errorMessage: '' })
    try {
      await callCloud('memoryService', { action: 'deleteMemory', memoryId })
      this.setData({ memories: this.data.memories.filter((item) => item._id !== memoryId) })
      wx.showToast({ title: '已删除', icon: 'success' })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ deletingId: '' })
    }
  },
})
