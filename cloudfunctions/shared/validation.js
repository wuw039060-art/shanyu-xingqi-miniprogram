const { AppError } = require('./errors')

const MESSAGE_TYPES = new Set(['text', 'voice_text'])

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function validateMessage(input = {}) {
  const content = cleanText(input.content)
  const type = cleanText(input.type) || 'text'

  if (!content) {
    throw new AppError('EMPTY_MESSAGE', '先说点什么吧。')
  }
  if (content.length > 2000) {
    throw new AppError('MESSAGE_TOO_LONG', '这段话有点长，可以分几次说。')
  }
  if (!MESSAGE_TYPES.has(type)) {
    throw new AppError('INVALID_MESSAGE_TYPE', '暂不支持这种消息类型。')
  }

  return { content, type }
}

function validateProfile(input = {}) {
  const profile = {
    nickname: cleanText(input.nickname),
    school: cleanText(input.school),
    grade: cleanText(input.grade),
    className: cleanText(input.className),
    avatarUrl: cleanText(input.avatarUrl),
  }

  if (!profile.nickname || !profile.school || !profile.grade) {
    throw new AppError('INVALID_PROFILE', '请填写昵称、学校和年级。')
  }
  if (profile.nickname.length > 20) {
    throw new AppError('INVALID_PROFILE', '昵称不能超过 20 个字。')
  }
  if (profile.school.length > 50 || profile.className.length > 30) {
    throw new AppError('INVALID_PROFILE', '学校或班级名称过长。')
  }
  if (profile.avatarUrl && !profile.avatarUrl.startsWith('cloud://')) {
    throw new AppError('INVALID_PROFILE', '头像文件地址不正确，请重新选择。')
  }

  return profile
}

module.exports = {
  validateMessage,
  validateProfile,
}
