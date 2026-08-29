const { AppError } = require('./errors')
const { getAgeTheme } = require('../age-theme')

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function validateProfile(input = {}) {
  const profile = {
    nickname: clean(input.nickname),
    school: clean(input.school),
    grade: clean(input.grade),
    className: clean(input.className),
    avatarUrl: clean(input.avatarUrl),
  }
  if (!profile.nickname || !profile.school || !profile.grade) {
    throw new AppError('INVALID_PROFILE', '请填写昵称、学校和年级。')
  }
  profile.ageTheme = getAgeTheme(profile.grade)
  if (!profile.ageTheme) {
    throw new AppError('INVALID_PROFILE', '请选择支持的年级。')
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

module.exports = { validateProfile }
