const { callCloud } = require('../../services/cloud')
Page({
  data: { loading: true, saving: false, confirming: false, content: '', letterId: '', letters: [], errorMessage: '' },
  onShow() { if (!this.data.confirming) this.loadLetters() },
  async loadLetters() {
    this.setData({ loading: true, errorMessage: '' })
    try {
      const [letters, memories] = await Promise.all([
        callCloud('familyLetterService', { action: 'list' }),
        callCloud('memoryService', { action: 'listMemories' }).catch(() => []),
      ])
      const draft = (letters || []).find((item) => item.status === 'draft')
      const shareable = (memories || []).filter((item) => ['interest', 'preference', 'event', 'goal', 'explicit'].includes(item.type)).slice(0, 3)
      const candidate = shareable.length
        ? `这周我想告诉你们：\n${shareable.map((item) => `· ${item.content}`).join('\n')}\n\n这些都是我最近想分享的小事。`
        : ''
      this.setData({ letters: letters || [], ...(draft ? { letterId: draft._id, content: draft.content } : (!this.data.content && candidate ? { content: candidate } : {})) })
    } catch (error) { this.setData({ errorMessage: error.message }) }
    finally { this.setData({ loading: false }) }
  },
  onInput(event) { this.setData({ content: event.detail.value, errorMessage: '' }) },
  async saveDraft(showToast = true) {
    if (this.data.saving || !this.data.content.trim()) return null
    this.setData({ saving: true, errorMessage: '' })
    try {
      const letter = await callCloud('familyLetterService', { action: 'saveDraft', letterId: this.data.letterId, content: this.data.content })
      this.setData({ letterId: letter._id })
      if (showToast) wx.showToast({ title: '草稿已保存', icon: 'success' })
      return letter
    } catch (error) { this.setData({ errorMessage: error.message }); return null }
    finally { this.setData({ saving: false }) }
  },
  async confirmLetter() {
    if (this.data.confirming) return
    if (!this.data.content.trim()) { this.setData({ errorMessage: '写下一点想对家人说的话吧。' }); return }
    this.setData({ confirming: true, errorMessage: '' })
    try {
      const letter = await this.saveDraft(false)
      if (!letter) return
      const confirmed = await callCloud('familyLetterService', { action: 'confirm', letterId: letter._id })
      this.setData({ content: '', letterId: '' })
      wx.navigateTo({ url: `/pages/family-letter-view/family-letter-view?token=${encodeURIComponent(confirmed.shareToken)}&letterId=${encodeURIComponent(letter._id)}&mine=1` })
    } catch (error) { this.setData({ errorMessage: error.message }) }
    finally { this.setData({ confirming: false }) }
  },
  openLetter(event) {
    const token = event.currentTarget.dataset.token
    if (token) wx.navigateTo({ url: `/pages/family-letter-view/family-letter-view?token=${encodeURIComponent(token)}&mine=1` })
  },
})
