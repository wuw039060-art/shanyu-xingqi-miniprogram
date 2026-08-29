function callCloud(name, data = {}) {
  return wx.cloud.callFunction({ name, data }).then(({ result }) => {
    if (!result || !result.ok) {
      const error = result && result.error
      const appError = new Error((error && error.message) || '网络好像有点慢，稍后再试一次。')
      appError.code = (error && error.code) || 'CLOUD_ERROR'
      if (appError.code === 'UNAUTHENTICATED') {
        getApp().globalData.session = null
        try { wx.removeStorageSync('publicAccountSession') } catch (_) {}
        wx.reLaunch({ url: '/pages/login/login' })
      }
      throw appError
    }
    return result.data
  }).catch((error) => {
    if (error && error.code) throw error
    const rawMessage = String((error && (error.errMsg || error.message)) || '')
    if (Number(error && error.errCode) === -601034 || rawMessage.includes('-601034')) {
      const cloudError = new Error('小程序云开发尚未开通，请联系项目管理员。')
      cloudError.code = 'CLOUD_NOT_ENABLED'
      throw cloudError
    }
    const networkError = new Error('网络好像有点慢，稍后再试一次。')
    networkError.code = 'CLOUD_TRANSPORT_ERROR'
    throw networkError
  })
}

module.exports = { callCloud }
