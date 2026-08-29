const { callCloud } = require('../../services/cloud')

Page({
  data: {
    conversations: [],
    loading: true,
    errorMessage: '',
  },

  onShow() {
    this.loadHistory()
  },

  async loadHistory() {
    this.setData({ loading: true, errorMessage: '' })
    try {
      const conversations = await callCloud('chatService', { action: 'listConversations' })
      this.setData({ conversations: conversations || [] })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  openConversation(event) {
    wx.setStorageSync('selectedConversationId', event.currentTarget.dataset.id)
    wx.switchTab({ url: '/pages/chat/chat' })
  },
})
