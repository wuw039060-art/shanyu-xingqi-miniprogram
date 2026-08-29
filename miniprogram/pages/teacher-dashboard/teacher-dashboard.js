const { callCloud } = require('../../services/cloud')
const { alertTemplateId } = require('../../config/env')
const { acknowledgeAlertOptimistically, buildTeacherDashboardView } = require('../../utils/teacher-dashboard')
const { createSessionCache } = require('../../utils/session-cache')

function formatTime(value) {
  if (!value) return '刚刚'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (item) => String(item).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

Page({
  data: {
    session: null,
    loading: true,
    dashboard: { summary: { studentCount: 0, openAlertCount: 0, totalAlertCount: 0, levelCounts: { red: 0, orange: 0, yellow: 0 }, statusCounts: { pending: 0, in_progress: 0, watching: 0, resolved: 0 }, highPriorityCount: 0 }, students: [], alerts: [] },
    notificationActive: false,
    notificationReady: false,
    notificationConfigured: Boolean(alertTemplateId),
    subscribing: false,
    adding: false,
    acknowledgingIds: {},
    studentUsername: '',
    errorMessage: '',
  },

  onLoad() {
    this.prepare()
  },

  onShow() {
    if (this.data.session && !this.data.loading) {
      Promise.all([this.loadDashboard(), this.loadNotificationStatus()]).catch((error) => {
        this.setData({ errorMessage: error.message })
      })
    }
  },

  async onPullDownRefresh() {
    await this.loadDashboard()
    wx.stopPullDownRefresh()
  },

  async prepare() {
    this.setData({ loading: true, errorMessage: '' })
    try {
      const cachedSession = getApp().globalData.session
      const session = cachedSession && cachedSession.role === 'teacher'
        ? cachedSession
        : await callCloud('authService', { action: 'getSession' })
      if (!session) {
        wx.reLaunch({ url: '/pages/login/login' })
        return
      }
      if (session.role !== 'teacher') {
        wx.reLaunch({ url: '/pages/login/login' })
        return
      }
      getApp().globalData.session = session
      this.setData({ session })
      await Promise.all([this.loadDashboard(), this.loadNotificationStatus()])
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  async loadDashboard() {
    const result = await callCloud('teacherService', { action: 'getDashboard' })
    this.setData({ dashboard: buildTeacherDashboardView(result, formatTime) })
  },

  async loadNotificationStatus() {
    const status = await callCloud('alertService', { action: 'getStatus' })
    this.setData({
      notificationActive: Boolean(status && (status.enabled ?? status.active)),
      notificationReady: Boolean(status && (status.deliveryReady ?? status.active)),
    })
  },

  onStudentUsernameInput(event) {
    this.setData({ studentUsername: event.detail.value, errorMessage: '' })
  },

  async addStudent() {
    if (this.data.adding) return
    const username = this.data.studentUsername.trim()
    if (!username) {
      this.setData({ errorMessage: '请输入学生账号。' })
      return
    }
    this.setData({ adding: true, errorMessage: '' })
    try {
      await callCloud('teacherService', { action: 'addStudent', username })
      this.setData({ studentUsername: '' })
      await this.loadDashboard()
      wx.showToast({ title: '已添加学生', icon: 'success' })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ adding: false })
    }
  },

  requestRemoveStudent(event) {
    const studentId = event.currentTarget.dataset.id
    const name = event.currentTarget.dataset.name
    wx.showModal({
      title: `移除${name || '这位学生'}？`,
      content: '移除后，你将不再看到该学生的新预警。',
      confirmText: '移除',
      confirmColor: '#B64B4B',
      success: (result) => {
        if (result.confirm) this.removeStudent(studentId)
      },
    })
  },

  async removeStudent(studentId) {
    try {
      await callCloud('teacherService', { action: 'removeStudent', studentId })
      await this.loadDashboard()
      wx.showToast({ title: '已移除', icon: 'success' })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    }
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
      this.setData({ notificationActive: true, notificationReady: true })
      wx.showToast({ title: '已允许预警通知', icon: 'success' })
    } catch (error) {
      this.setData({ errorMessage: error.message || '通知开启失败，请稍后重试。' })
    } finally {
      this.setData({ subscribing: false })
    }
  },

  async acknowledgeAlert(event) {
    const alertId = event.currentTarget.dataset.id
    if (this.data.acknowledgingIds[alertId]) return
    const previousDashboard = this.data.dashboard
    this.setData({
      dashboard: acknowledgeAlertOptimistically(previousDashboard, alertId),
      [`acknowledgingIds.${alertId}`]: true,
      errorMessage: '',
    })
    try {
      await callCloud('teacherService', { action: 'startCare', alertId })
      wx.showToast({ title: '已开始跟进', icon: 'success' })
    } catch (error) {
      this.setData({ dashboard: previousDashboard, errorMessage: error.message })
    } finally {
      this.setData({ [`acknowledgingIds.${alertId}`]: false })
    }
  },

  openCareCase(event) {
    wx.navigateTo({ url: `/pages/care-case/care-case?id=${encodeURIComponent(event.currentTarget.dataset.id)}` })
  },

  async logout() {
    await callCloud('authService', { action: 'logout' }).catch(() => null)
    getApp().globalData.session = null
    createSessionCache(wx).clear()
    wx.reLaunch({ url: '/pages/login/login' })
  },
})
