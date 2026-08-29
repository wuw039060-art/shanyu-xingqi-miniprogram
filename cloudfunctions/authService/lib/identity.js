const { AppError } = require('./errors')

function requireOpenId(getContext) {
  const context = getContext()
  if (!context || !context.OPENID) throw new AppError('UNAUTHENTICATED', '无法确认当前微信身份。')
  return context.OPENID
}

module.exports = { requireOpenId }
