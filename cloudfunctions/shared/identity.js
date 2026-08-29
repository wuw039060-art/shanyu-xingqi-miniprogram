const { AppError } = require('./errors')

function requireOpenId(getContext) {
  const context = typeof getContext === 'function' ? getContext() : null
  const openid = context && context.OPENID

  if (typeof openid !== 'string' || !openid.trim()) {
    throw new AppError('UNAUTHENTICATED', '登录状态失效，请重新打开小程序。')
  }

  return openid.trim()
}

module.exports = {
  requireOpenId,
}
