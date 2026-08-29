const { AppError } = require('./errors')

function validateMessage(input = {}) {
  const content = typeof input.content === 'string' ? input.content.trim() : ''
  const type = input.type || 'text'
  const clientMessageId = typeof input.clientMessageId === 'string'
    ? input.clientMessageId.trim()
    : ''

  if (!content) throw new AppError('EMPTY_MESSAGE', '先说点什么吧。')
  if (content.length > 2000) throw new AppError('MESSAGE_TOO_LONG', '这段话有点长，可以分几次说。')
  if (!['text', 'voice_text'].includes(type)) {
    throw new AppError('INVALID_MESSAGE_TYPE', '暂不支持这种消息类型。')
  }
  if (!clientMessageId || clientMessageId.length > 80) {
    throw new AppError('INVALID_REQUEST_ID', '消息标识无效，请重试。')
  }

  return { content, type, clientMessageId }
}

module.exports = { validateMessage }
