const { callCloud } = require('../../services/cloud')
const { GRADES, getAgeTheme } = require('../../utils/age-theme')

Page({
  data: {
    form: {
      nickname: '',
      school: '',
      grade: '',
      className: '',
      avatarUrl: '',
    },
    grades: GRADES,
    gradeIndex: -1,
    ageTheme: 'primary_warm',
    loading: true,
    saving: false,
    editing: false,
    errorMessage: '',
    avatarUploading: false,
  },

  onLoad(options) {
    this.setData({ editing: options.mode === 'edit' })
    this.loadProfile()
  },

  async loadProfile() {
    try {
      const profile = await callCloud('profileService', { action: 'getProfile' })
      if (profile && profile.school && profile.grade && !this.data.editing) {
        getApp().globalData.profile = profile
        wx.switchTab({ url: '/pages/chat/chat' })
        return
      }
      if (profile) {
        this.setData({
          form: {
            nickname: profile.nickname || '',
            school: profile.school || '',
            grade: profile.grade || '',
            className: profile.className || '',
            avatarUrl: profile.avatarUrl || '',
          },
          gradeIndex: GRADES.indexOf(profile.grade),
          ageTheme: profile.ageTheme || getAgeTheme(profile.grade) || 'primary_warm',
        })
      } else {
        const session = getApp().globalData.session
        if (session && session.displayName) {
          this.setData({ 'form.nickname': session.displayName })
        }
      }
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ loading: false })
    }
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: event.detail.value, errorMessage: '' })
  },

  onGradeChange(event) {
    const gradeIndex = Number(event.detail.value)
    this.setData({
      gradeIndex,
      'form.grade': GRADES[gradeIndex],
      ageTheme: getAgeTheme(GRADES[gradeIndex]) || 'primary_warm',
      errorMessage: '',
    })
  },

  async chooseAvatar(event) {
    const tempFilePath = event.detail.avatarUrl
    if (!tempFilePath || this.data.avatarUploading) return
    const session = getApp().globalData.session
    if (!session || !session.accountId) { this.setData({ errorMessage: '登录状态已失效，请重新登录。' }); return }
    this.setData({ avatarUploading: true, errorMessage: '' })
    try {
      const match = /\.(png|jpe?g|webp)$/i.exec(tempFilePath)
      const cloudPath = `avatars/${session.accountId}/${Date.now()}.${match ? match[1] : 'jpg'}`
      const result = await wx.cloud.uploadFile({ cloudPath, filePath: tempFilePath })
      this.setData({ 'form.avatarUrl': result.fileID })
      wx.showToast({ title: '头像已选择', icon: 'success' })
    } catch (error) { this.setData({ errorMessage: '头像上传失败，请稍后再试。' }) }
    finally { this.setData({ avatarUploading: false }) }
  },

  async onSubmit() {
    if (this.data.saving) return
    const { nickname, school, grade } = this.data.form
    if (!nickname.trim() || !school.trim() || !grade) {
      this.setData({ errorMessage: '请填写昵称、学校和年级。' })
      return
    }

    this.setData({ saving: true, errorMessage: '' })
    try {
      const profile = await callCloud('profileService', {
        action: 'saveProfile',
        profile: this.data.form,
      })
      getApp().globalData.profile = profile
      if (this.data.editing) {
        wx.navigateBack({
          fail: () => wx.switchTab({ url: '/pages/profile/profile' }),
        })
        return
      }
      wx.switchTab({ url: '/pages/chat/chat' })
    } catch (error) {
      this.setData({ errorMessage: error.message })
    } finally {
      this.setData({ saving: false })
    }
  },

})
