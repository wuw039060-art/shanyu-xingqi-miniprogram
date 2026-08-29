function resolveMicrophonePermission({ scopeRecord, microphoneAuthorized } = {}) {
  if (microphoneAuthorized === 'denied') return 'system_denied'
  if (scopeRecord === true) return 'allowed'
  if (scopeRecord === false) return 'scope_denied'
  return 'request'
}

function recorderErrorMessage(error = {}) {
  const message = String(error.errMsg || error.message || '').toLowerCase()
  if (message.includes('privacy')) {
    return '需要先同意小程序隐私保护指引，才能使用语音输入。'
  }
  if (message.includes('system permission') || message.includes('microphone unauthorized')) {
    return '手机系统没有给微信麦克风权限，请到系统设置中开启后再试。'
  }
  if (message.includes('auth deny') || message.includes('authorize')
    || message.includes('scope.record') || message.includes('permission')) {
    return '小程序麦克风权限尚未生效，请在右上角“…”的小程序设置中开启。'
  }
  return '录音没有成功启动，请松开后再按住说话。'
}

module.exports = { resolveMicrophonePermission, recorderErrorMessage }
