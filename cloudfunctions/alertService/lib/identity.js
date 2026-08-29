const { AppError } = require('./errors')

function requireOpenId(getContext) {
  const openid = getContext()?.OPENID
  if (typeof openid !== 'string' || !openid.trim()) {
    throw new AppError('UNAUTHENTICATED', '登录状态失效，请重新打开小程序。')
  }
  return openid.trim()
}

module.exports = { requireOpenId }
