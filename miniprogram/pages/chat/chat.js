const { callCloud } = require('../../services/cloud')
const {
  beginSending,
  completeSending,
  failSending,
  findPersistedExchange,
} = require('../../utils/message-state')

function createClientMessageId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

Page({
  data: {
    messages: [],
    hasMessages: false,
    draft: '',
    pending: null,
    sending: false,
    loading: true,
    conversationId: '',
    scrollTarget: '',
    errorMessage: '',
    quickPrompts: ['学校里的事', '朋友', '家里的事', '最近有点烦', '就是想聊聊'],
    ageTheme: 'primary_warm',
    nickname: '',
  },

  onShow() {
    this.prepareChat()
  },

  async prepareChat() {
    if (this.data.sending) return
    const selectedId = wx.getStorageSync('selectedConversationId')
    if (this._prepared && !selectedId) return
    this.setData({ loading: true, errorMessage: '' })
    try {
      const app = getApp()
      const profile = app.globalData.profile
        || await callCloud('profileService', { action: 'getProfile' })
      if (!profile) {
        wx.reLaunch({ url: '/pages/onboarding/onboarding' })
        return
      }
      app.globalData.profile = profile
      this.setData({
        ageTheme: profile.ageTheme || 'primary_warm',
        nickname: profile.nickname || '',
      })

      if (selectedId) wx.removeStorageSync('selectedConversationId')
      const conversations = await callCloud('chatService', { action: 'listConversations' })
      const latestConversationId = conversations && conversations[0] ? conversations[0]._id : ''
      const conversationId = selectedId || this.data.conversationId || latestConversationId || ''

      if (!conversationId) {
        this.setData({ messages: [], hasMessages: false, conversationId: '' })
        this._prepared = true
        return
      }
      const messages = await callCloud('chatService', {
        action: 'getMessages',
        conversationId,
      })
      this.setData({ messages, hasMessages: messages.length > 0, conversationId })
      this.scrollToBottom(messages)
      this._prepared = true
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  onInput(event) {
    this.setData({ draft: event.detail.value, errorMessage: '' })
  },

  onComposerChange(event) {
    this.setData({ draft: event.detail.value, errorMessage: '' })
  },

  choosePrompt(event) {
    const prompt = event.currentTarget.dataset.prompt
    const openings = {
      '学校里的事': '我想聊聊学校里发生的事。',
      '朋友': '我最近和朋友之间有点事。',
      '家里的事': '我想说说家里的事。',
      '最近有点烦': '我最近有点烦，但不知道从哪说起。',
      '就是想聊聊': '没什么特别的，就是想找你聊聊。',
    }
    this.setData({ draft: openings[prompt] || prompt })
  },

  openHelp() { wx.navigateTo({ url: '/pages/help/help' }) },

  startNewConversation() {
    if (this.data.sending) return
    const reset = () => {
      wx.removeStorageSync('selectedConversationId')
      this._prepared = true
      this.setData({ messages: [], hasMessages: false, conversationId: '', draft: '', pending: null, errorMessage: '', scrollTarget: '' })
      wx.showToast({ title: '新对话已打开', icon: 'none' })
    }
    if (!this.data.hasMessages) { reset(); return }
    wx.showModal({
      title: '开启新对话？',
      content: '现在的聊天会保留在“我的 → 以前聊过的”。小星记住的成长信息会在不同对话间继续共用。',
      confirmText: '开启',
      success: (result) => { if (result.confirm) reset() },
    })
  },

  async onSend(event) {
    if (this.data.sending) return
    const eventContent = event && event.detail && event.detail.content
    const content = (eventContent || this.data.draft || '').trim()
    const type = (event && event.detail && event.detail.type) || 'text'
    if (!content) return

    const pending = { content, type, clientMessageId: createClientMessageId() }
    const optimisticState = beginSending(this.data, pending)
    this.setData(optimisticState, () => this.scrollToBottom(optimisticState.messages, true))

    try {
      const exchange = await callCloud('chatService', {
        action: 'sendMessage',
        conversationId: this.data.conversationId || undefined,
        ...pending,
      })
      const nextState = completeSending(this.data, exchange)
      nextState.conversationId = exchange.conversationId
      this.setData(nextState)
      this.scrollToBottom(nextState.messages)
    } catch (error) {
      const recovered = await this.recoverPersistedSend(pending)
      if (!recovered) this.setData(failSending(this.data, error.message))
    }
  },

  async recoverPersistedSend(pending) {
    try {
      let conversationId = this.data.conversationId
      if (!conversationId) {
        const conversations = await callCloud('chatService', { action: 'listConversations' })
        conversationId = conversations && conversations[0] ? conversations[0]._id : ''
      }
      if (!conversationId) return false

      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 500))
        const messages = await callCloud('chatService', {
          action: 'getMessages',
          conversationId,
        })
        const exchange = findPersistedExchange(messages, pending)
        if (!exchange) continue
        const nextState = completeSending(this.data, exchange)
        nextState.conversationId = conversationId
        this.setData(nextState)
        this.scrollToBottom(nextState.messages)
        return true
      }
    } catch (_) {
      return false
    }
    return false
  },

  scrollToBottom(messages = this.data.messages, showThinking = false) {
    if (showThinking) {
      this.setData({ scrollTarget: 'typing-indicator' })
      return
    }
    const last = messages[messages.length - 1]
    if (last && last._id) {
      this.setData({ scrollTarget: `message-${last._id}` })
    }
  },
})
