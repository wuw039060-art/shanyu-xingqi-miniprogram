const { callCloud } = require('../../services/cloud')
Page({
  data: { alertId: '', loading: true, saving: false, careCase: null, note: '', type: 'talked', errorMessage: '', statusOptions: [{key:'in_progress',label:'跟进中'},{key:'watching',label:'观察中'},{key:'resolved',label:'已完成'}] },
  onLoad(options) { this.setData({ alertId: options.id || '' }); this.loadCase() },
  async loadCase() { this.setData({ loading: true }); try { this.setData({ careCase: await callCloud('teacherService', { action: 'getCareCase', alertId: this.data.alertId }) }) } catch (error) { this.setData({ errorMessage: error.message }) } finally { this.setData({ loading: false }) } },
  onNote(event) { this.setData({ note: event.detail.value }) },
  async addAction() { if (!this.data.note.trim() || this.data.saving) return; this.setData({ saving: true, errorMessage: '' }); try { await callCloud('teacherService', { action: 'addCareAction', alertId: this.data.alertId, type: this.data.type, note: this.data.note }); this.setData({ note: '' }); await this.loadCase(); wx.showToast({ title: '记录已保存，可以进入下一阶段', icon: 'none' }) } catch (error) { this.setData({ errorMessage: error.message }) } finally { this.setData({ saving: false }) } },
  async setStatus(event) { const status = event.currentTarget.dataset.status; if (!status || this.data.saving) return; this.setData({ saving: true, errorMessage: '' }); try { await callCloud('teacherService', { action: 'setCareStatus', alertId: this.data.alertId, status }); await this.loadCase(); wx.showToast({ title: status === 'resolved' ? '关爱事项已完成' : '已进入下一阶段', icon: 'success' }) } catch (error) { this.setData({ errorMessage: error.message }) } finally { this.setData({ saving: false }) } },
})
