const { callCloud } = require('../../services/cloud')
const { createSessionCache } = require('../../utils/session-cache')

Page({
  data: {
    profile: null,
    avatarText: '星',
    loading: true,
    errorMessage: '',
  },

  onShow() {
    this.loadProfile()
  },

  async loadProfile() {
    const cachedProfile = getApp().globalData.profile
    if (cachedProfile) {
      this.setData({
        profile: cachedProfile,
        avatarText: cachedProfile.nickname ? cachedProfile.nickname.slice(0, 1) : '星',
        loading: false,
        errorMessage: '',
      })
    } else {
      this.setData({ loading: true, errorMessage: '' })
    }
    try {
      const profile = await callCloud('profileService', { action: 'getProfile' })
      getApp().globalData.profile = profile || null
      this.setData({
        profile,
        avatarText: profile && profile.nickname ? profile.nickname.slice(0, 1) : '星',
      })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  editProfile() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding?mode=edit' })
  },

  openMemories() {
    wx.switchTab({ url: '/pages/growth/growth' })
  },

  openHistory() { wx.navigateTo({ url: '/pages/history/history' }) },

  async logout() {
    await callCloud('authService', { action: 'logout' }).catch(() => null)
    getApp().globalData.session = null
    getApp().globalData.profile = null
    createSessionCache(wx).clear()
    wx.reLaunch({ url: '/pages/login/login' })
  },

})
