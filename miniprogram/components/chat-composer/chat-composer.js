const { callCloud } = require('../../services/cloud')
const {
  startRecording,
  updateCancelGesture,
  finishRecording,
  applyTranscription,
} = require('../../utils/recorder-state')
const {
  resolveMicrophonePermission,
  recorderErrorMessage,
} = require('../../utils/microphone-permission')

function requestId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

Component({
  properties: {
    value: { type: String, value: '' },
    disabled: { type: Boolean, value: false },
  },

  data: {
    inputMode: 'text',
    textFocused: false,
    draft: '',
    draftType: 'text',
    recording: false,
    cancelled: false,
    transcribing: false,
    errorMessage: '',
    startedAt: 0,
    startY: 0,
    outcome: null,
    recordPermissionGranted: false,
  },

  observers: {
    value(value) {
      if (!this.data.recording && value !== this.data.draft) {
        this.setData({ draft: value || '' })
      }
    },
  },

  lifetimes: {
    attached() {
      this.recorder = wx.getRecorderManager()
      this.recorder.onStart(() => {
        this.setData({ recordPermissionGranted: true, errorMessage: '' })
      })
      this.recorder.onStop((result) => this.handleRecorderStop(result))
      this.recorder.onError((error) => {
        this.voiceTouchActive = false
        this.setData({
          recording: false,
          transcribing: false,
          recordPermissionGranted: false,
          errorMessage: recorderErrorMessage(error),
        })
      })
      this.refreshRecordPermission()
    },
  },

  pageLifetimes: {
    show() {
      this.refreshRecordPermission()
    },
  },

  methods: {
    async toggleMode() {
      if (this.properties.disabled || this.data.transcribing) return
      if (this.data.inputMode === 'voice') {
        this.setData({ inputMode: 'text', textFocused: false, errorMessage: '' }, () => {
          setTimeout(() => this.setData({ textFocused: true }), 40)
        })
        return
      }

      this.setData({ inputMode: 'voice', textFocused: false, errorMessage: '' })
      await this.ensureRecordPermission(true)
    },

    onInput(event) {
      this.setData({ draft: event.detail.value, draftType: 'text', errorMessage: '' })
      this.triggerEvent('change', { value: event.detail.value })
    },

    onTextFocus() {
      this.setData({ textFocused: true })
    },

    onTextBlur() {
      this.setData({ textFocused: false })
    },

    send() {
      const content = this.data.draft.trim()
      if (!content || this.properties.disabled || this.data.transcribing) return
      this.triggerEvent('send', { content, type: this.data.draftType })
      this.setData({ draft: '', draftType: 'text' })
      this.triggerEvent('change', { value: '' })
    },

    async readPermissionState() {
      const setting = await new Promise((resolve) => {
        wx.getSetting({ success: resolve, fail: () => resolve({ authSetting: {} }) })
      })
      let appSetting = {}
      try {
        if (typeof wx.getAppAuthorizeSetting === 'function') appSetting = wx.getAppAuthorizeSetting() || {}
      } catch (_) {}
      return resolveMicrophonePermission({
        scopeRecord: setting.authSetting && setting.authSetting['scope.record'],
        microphoneAuthorized: appSetting.microphoneAuthorized,
      })
    },

    async refreshRecordPermission() {
      const permissionState = await this.readPermissionState()
      if (permissionState === 'allowed') {
        this.setData({ recordPermissionGranted: true, errorMessage: '' })
        return true
      }
      this.setData({ recordPermissionGranted: false })
      return false
    },

    openPermissionSettings(permissionState) {
      if (permissionState === 'system_denied' && typeof wx.openAppAuthorizeSetting === 'function') {
        wx.openAppAuthorizeSetting({ complete: () => this.refreshRecordPermission() })
        return
      }
      wx.openSetting({
        success: (result) => {
          const granted = Boolean(result.authSetting && result.authSetting['scope.record'])
          this.setData({
            recordPermissionGranted: granted,
            errorMessage: granted ? '' : '麦克风权限尚未开启，也可以切回键盘输入。',
          })
        },
      })
    },

    showPermissionGuide(permissionState) {
      const systemDenied = permissionState === 'system_denied'
      wx.showModal({
        title: '需要麦克风权限',
        content: systemDenied
          ? '请在手机系统设置中允许微信使用麦克风，然后返回小程序。'
          : '请在小程序设置中开启麦克风，就可以像微信一样按住说话。',
        confirmText: '去设置',
        success: (result) => {
          if (result.confirm) this.openPermissionSettings(permissionState)
        },
      })
    },

    async ensureRecordPermission(offerSettings = false) {
      if (this.data.recordPermissionGranted) return true
      let permissionState = await this.readPermissionState()
      if (permissionState === 'allowed') {
        this.setData({ recordPermissionGranted: true, errorMessage: '' })
        return true
      }

      if (permissionState === 'request') {
        const granted = await new Promise((resolve) => {
          wx.authorize({
            scope: 'scope.record',
            success: () => resolve(true),
            fail: () => resolve(false),
          })
        })
        if (granted) {
          this.setData({ recordPermissionGranted: true, errorMessage: '' })
          return true
        }
        permissionState = await this.readPermissionState()
      }

      const message = permissionState === 'system_denied'
        ? '手机系统没有给微信麦克风权限，请到系统设置中开启。'
        : '请在小程序设置中开启麦克风，才能按住说话。'
      this.setData({ recordPermissionGranted: false, errorMessage: message })
      if (offerSettings) this.showPermissionGuide(permissionState)
      return false
    },

    startVoice(event) {
      if (this.properties.disabled || this.data.transcribing) return
      this.voiceTouchActive = true
      if (this.data.recording) return
      const startY = event.touches && event.touches[0] ? event.touches[0].pageY : 0
      this.setData(startRecording(this.data, Date.now(), startY))
      try {
        // 以录音接口的实际结果为准，避免系统权限已开启但 getSetting 状态未及时刷新的误判。
        this.recorder.start({
          duration: 60000,
          sampleRate: 16000,
          numberOfChannels: 1,
          encodeBitRate: 48000,
          format: 'mp3',
        })
      } catch (error) {
        this.voiceTouchActive = false
        this.setData({ recording: false, errorMessage: recorderErrorMessage(error) })
      }
    },

    moveVoice(event) {
      if (!this.data.recording) return
      const currentY = event.touches && event.touches[0] ? event.touches[0].pageY : this.data.startY
      this.setData(updateCancelGesture(this.data, currentY))
    },

    endVoice() {
      this.voiceTouchActive = false
      if (!this.data.recording) return
      this.setData(finishRecording(this.data, Date.now()))
      this.recorder.stop()
    },

    async handleRecorderStop(result) {
      if (this.data.outcome === 'cancelled') {
        this.setData({ errorMessage: '' })
        return
      }
      if (this.data.outcome === 'too_short' || result.duration < 800) {
        this.setData({ errorMessage: '说话时间有点短，再试一次。' })
        return
      }

      this.setData({ transcribing: true, errorMessage: '' })
      try {
        const uploadRequestId = requestId()
        const { cloudPath } = await callCloud('transcribeAudio', {
          action: 'prepareUpload',
          requestId: uploadRequestId,
        })
        const upload = await wx.cloud.uploadFile({ cloudPath, filePath: result.tempFilePath })
        const transcription = await callCloud('transcribeAudio', {
          action: 'transcribe',
          fileId: upload.fileID,
        })
        const next = applyTranscription(this.data, transcription.text)
        this.setData(next)
        this.triggerEvent('change', { value: next.draft })
      } catch (error) {
        this.setData({ transcribing: false, errorMessage: error.message || '小星刚刚没听清，再说一次试试。' })
      }
    },
  },
})
