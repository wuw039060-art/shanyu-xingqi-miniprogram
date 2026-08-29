const { callCloud } = require('../../services/cloud')
Page({
  data: { token: '', letterId: '', mine: false, loading: true, revoking: false, letter: null, errorMessage: '' },
  onLoad(options) { this.setData({ token: decodeURIComponent(options.token || ''), letterId: decodeURIComponent(options.letterId || ''), mine: options.mine === '1' }); this.loadLetter() },
  async loadLetter() { try { this.setData({ letter: await callCloud('familyLetterService', { action: 'getShared', token: this.data.token }) }) } catch (error) { this.setData({ errorMessage: error.message }) } finally { this.setData({ loading: false }) } },
  onShareAppMessage() { return { title: '一封来自山隅星栖的星光来信', path: `/pages/family-letter-view/family-letter-view?token=${encodeURIComponent(this.data.token)}` } },
  async revoke() { if (!this.data.letterId || this.data.revoking) return; this.setData({ revoking: true }); try { await callCloud('familyLetterService', { action: 'revoke', letterId: this.data.letterId }); wx.showToast({ title: '已停止分享', icon: 'success' }); setTimeout(() => wx.navigateBack(), 500) } catch (error) { this.setData({ errorMessage: error.message }) } finally { this.setData({ revoking: false }) } },
})
