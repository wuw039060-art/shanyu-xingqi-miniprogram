const { callCloud } = require('../../services/cloud')
const { getAccountRoute } = require('../../utils/account-route')
const { buildRegistrationRequest } = require('../../utils/registration')
const { createSessionCache } = require('../../utils/session-cache')

Page({
  data: {
    checking: true,
    mode: 'login',
    username: '',
    password: '',
    displayName: '',
    registerRole: 'student',
    inviteCode: '',
    submitting: false,
    errorMessage: '',
  },

  onLoad() {
    this.restoreSession()
  },

  async restoreSession() {
    try {
      const sessionCache = createSessionCache(wx)
      const session = sessionCache.read()
        || await callCloud('authService', { action: 'getSession' })
      if (session) {
        getApp().globalData.session = session
        sessionCache.write(session)
        await this.routeAccount(session)
        return
      }
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ checking: false })
    }
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    this.setData({ [field]: event.detail.value, errorMessage: '' })
  },

  switchMode() {
    this.setData({
      mode: this.data.mode === 'login' ? 'register' : 'login',
      password: '',
      inviteCode: '',
      errorMessage: '',
    })
  },

  chooseRegisterRole(event) {
    this.setData({ registerRole: event.currentTarget.dataset.role, inviteCode: '', errorMessage: '' })
  },

  openDemo() { wx.navigateTo({ url: '/pages/demo/demo' }) },

  async submit() {
    if (this.data.submitting) return
    const username = this.data.username.trim()
    const password = this.data.password
    const registeringTeacher = this.data.mode === 'register' && this.data.registerRole === 'teacher'
    if (!username || !password || (this.data.mode === 'register' && !this.data.displayName.trim())
      || (registeringTeacher && !this.data.inviteCode.trim())) {
      this.setData({ errorMessage: '请完整填写账号信息。' })
      return
    }

    this.setData({ submitting: true, errorMessage: '' })
    try {
      const request = this.data.mode === 'register'
        ? buildRegistrationRequest(this.data.registerRole, {
          username,
          password,
          displayName: this.data.displayName.trim(),
          inviteCode: this.data.inviteCode.trim(),
        })
        : { action: 'login', username, password }
      const session = await callCloud('authService', request)
      getApp().globalData.session = session
      createSessionCache(wx).write(session)
      await this.routeAccount(session)
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ submitting: false })
    }
  },

  async routeAccount(session) {
    let hasProfile = false
    if (session.role === 'student') {
      const profile = await callCloud('profileService', { action: 'getProfile' })
      hasProfile = Boolean(profile && profile.school && profile.grade)
      getApp().globalData.profile = profile || null
    }
    const route = getAccountRoute(session, hasProfile)
    wx[route.method]({ url: route.url })
  },
})
