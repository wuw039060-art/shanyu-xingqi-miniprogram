const { cloudEnvId } = require('./config/env')

App({
  globalData: {
    profile: null,
    session: null,
  },

  onLaunch() {
    if (!wx.cloud) {
      console.error('当前微信基础库不支持云开发')
      return
    }

    wx.cloud.init({
      env: cloudEnvId || wx.cloud.DYNAMIC_CURRENT_ENV,
      traceUser: true,
    })
  },
})
