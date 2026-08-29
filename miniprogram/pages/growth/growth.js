const { callCloud } = require('../../services/cloud')
const { buildGrowthMap } = require('../../utils/growth')

Page({
  data: { loading: true, groups: [], hasGrowth: false, errorMessage: '', deletingId: '', dailyTask: '今天留意一件让你觉得不错的小事，晚上告诉小星。' },
  onShow() { this.loadGrowth() },
  async loadGrowth() {
    this.setData({ loading: true, errorMessage: '' })
    try {
      const memories = await callCloud('memoryService', { action: 'listMemories' })
      this.setData({ groups: buildGrowthMap(memories), hasGrowth: memories.length > 0 })
    } catch (error) { this.setData({ errorMessage: error.message }) }
    finally { this.setData({ loading: false }) }
  },
  openLetter() { wx.navigateTo({ url: '/pages/family-letter/family-letter' }) },
  openNeeds() { wx.navigateTo({ url: '/pages/needs/needs' }) },
  goChat() { wx.switchTab({ url: '/pages/chat/chat' }) },
  async deleteMemory(event) {
    const memoryId = event.currentTarget.dataset.id
    if (!memoryId || this.data.deletingId) return
    this.setData({ deletingId: memoryId })
    try { await callCloud('memoryService', { action: 'deleteMemory', memoryId }); await this.loadGrowth() }
    catch (error) { this.setData({ errorMessage: error.message }) }
    finally { this.setData({ deletingId: '' }) }
  },
})
