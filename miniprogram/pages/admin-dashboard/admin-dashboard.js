const { callCloud } = require('../../services/cloud')
const { createSessionCache } = require('../../utils/session-cache')

const CATEGORY_LABELS = {
  books: '书籍读物', school_supplies: '学习用品', clothing: '衣物生活', digital: '数码设备',
  sports: '体育相关', chinese: '语文阅读', math: '数学', english: '英语', science: '科学',
  arts: '艺术音乐', mental_health: '成长陪伴', safety: '安全教育', other: '其他',
}

function decorateGroups(groups = []) {
  const max = Math.max(1, ...groups.map((item) => item.count))
  return groups.map((item) => ({
    ...item,
    label: CATEGORY_LABELS[item.key] || item.key,
    width: Math.max(18, Math.round(item.count / max * 100)),
  }))
}

Page({
  data: {
    session: null,
    loading: true,
    dashboard: { accounts: { student: 0, teacher: 0 }, insight: { participantCount: 0, thisMonthCount: 0, statusCounts: { pending: 0, in_progress: 0, resolved: 0 } }, needs: { material: { total: 0, categories: [], keywords: [] }, teaching: { total: 0, categories: [], keywords: [] } } },
    invite: null,
    creatingInvite: false,
    errorMessage: '',
    updatingGroup: '',
    seedingDemo: false,
  },

  onLoad() { this.prepare() },

  async prepare() {
    try {
      const session = await callCloud('authService', { action: 'getSession' })
      if (!session || session.role !== 'project_admin') {
        wx.reLaunch({ url: '/pages/login/login' })
        return
      }
      const dashboard = await callCloud('adminService', { action: 'getDashboard' })
      dashboard.needs.material.categories = decorateGroups(dashboard.needs.material.categories)
      dashboard.needs.teaching.categories = decorateGroups(dashboard.needs.teaching.categories)
      this.setData({ session, dashboard })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  async createInvite() {
    if (this.data.creatingInvite) return
    this.setData({ creatingInvite: true, errorMessage: '' })
    try {
      const invite = await callCloud('adminService', { action: 'createTeacherInvite' })
      this.setData({ invite })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ creatingInvite: false })
    }
  },

  copyInvite() {
    if (!this.data.invite) return
    wx.setClipboardData({ data: this.data.invite.code })
  },

  async setGroupStatus(event) {
    const { kind, category, status } = event.currentTarget.dataset
    const key = `${kind}:${category}`
    if (this.data.updatingGroup) return
    this.setData({ updatingGroup: key, errorMessage: '' })
    try {
      await callCloud('adminService', { action: 'setNeedGroupStatus', kind, category, status })
      const dashboard = await callCloud('adminService', { action: 'getDashboard' })
      dashboard.needs.material.categories = decorateGroups(dashboard.needs.material.categories)
      dashboard.needs.teaching.categories = decorateGroups(dashboard.needs.teaching.categories)
      this.setData({ dashboard })
      wx.showToast({ title: status === 'resolved' ? '已标记满足' : '状态已更新', icon: 'success' })
    } catch (error) { this.setData({ errorMessage: error.message }) }
    finally { this.setData({ updatingGroup: '' }) }
  },

  async seedDemoData() {
    if (this.data.seedingDemo) return
    this.setData({ seedingDemo: true, errorMessage: '' })
    try {
      const result = await callCloud('adminService', { action: 'seedDemoData' })
      await this.prepare()
      wx.showModal({
        title: `已准备 ${result.accountCount} 个演示账号`,
        content: `账号：demo_yuxi、demo_teacher、demo_admin 等\n本次随机密码：${result.demoPassword}\n密码不会写入代码，请现在保存。`,
        showCancel: false,
        confirmText: '我已保存',
      })
    }
    catch (error) { this.setData({ errorMessage: error.message }) }
    finally { this.setData({ seedingDemo: false }) }
  },

  async logout() {
    await callCloud('authService', { action: 'logout' }).catch(() => null)
    getApp().globalData.session = null
    createSessionCache(wx).clear()
    wx.reLaunch({ url: '/pages/login/login' })
  },
})
