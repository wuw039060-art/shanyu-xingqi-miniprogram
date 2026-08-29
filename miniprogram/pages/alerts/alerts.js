const { callCloud } = require('../../services/cloud')
const { alertTemplateId } = require('../../config/env')

function normalizeAlert(alert) {
  const createdAt = alert.createdAt
  let createdAtText = '刚刚'
  if (createdAt) {
    const date = createdAt instanceof Date ? createdAt : new Date(createdAt)
    if (!Number.isNaN(date.getTime())) {
      createdAtText = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    }
  }
  return { ...alert, createdAtText }
}

Page({
  data: {
    loading: true,
    subscribing: false,
    active: false,
    deliveryReady: false,
    configured: Boolean(alertTemplateId),
    alerts: [],
    errorMessage: '',
  },

  onShow() {
    this.loadStatus()
  },

  async loadStatus() {
    this.setData({ loading: true, errorMessage: '' })
    try {
      const status = await callCloud('alertService', { action: 'getStatus' })
      const active = Boolean(status && (status.enabled ?? status.active))
      this.setData({ active, deliveryReady: Boolean(status && (status.deliveryReady ?? status.active)) })
      if (active) await this.loadAlerts()
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  async loadAlerts() {
    const alerts = await callCloud('alertService', { action: 'listAlerts' })
    this.setData({ alerts: (alerts || []).map(normalizeAlert) })
  },

  async enableNotifications() {
    if (this.data.subscribing) return
    if (!alertTemplateId) {
      wx.showToast({ title: '请先配置订阅消息模板', icon: 'none' })
      return
    }

    this.setData({ subscribing: true, errorMessage: '' })
    try {
      const result = await wx.requestSubscribeMessage({ tmplIds: [alertTemplateId] })
      if (result[alertTemplateId] !== 'accept') {
        wx.showToast({ title: '已暂不接收通知', icon: 'none' })
        return
      }
      await callCloud('alertService', { action: 'registerRecipient' })
      this.setData({ active: true, deliveryReady: true })
      await this.loadAlerts()
      wx.showToast({ title: '已允许紧急通知', icon: 'success' })
    } catch (error) {
      this.setData({ errorMessage: error.message || '通知开启失败，稍后再试。' })
    } finally {
      this.setData({ subscribing: false })
    }
  },
})
