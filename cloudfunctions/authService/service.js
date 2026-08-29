const { AppError } = require('./lib/errors')

function normalizeUsername(value) {
  return String(value || '').trim().toLowerCase()
}

function validateCredentials(input, { registration = false } = {}) {
  const username = String(input && input.username || '').trim()
  const usernameNormalized = normalizeUsername(username)
  const password = String(input && input.password || '')
  if (!/^[a-zA-Z0-9_.-]{4,32}$/.test(username)) {
    throw new AppError('VALIDATION_ERROR', '账号请使用 4‑32 位字母、数字或 _.-。')
  }
  if (password.length < 8 || password.length > 64) {
    throw new AppError('VALIDATION_ERROR', '密码需要 8‑64 个字符。')
  }
  if (registration) {
    const displayName = String(input.displayName || '').trim()
    if (!displayName || displayName.length > 20) {
      throw new AppError('VALIDATION_ERROR', '请填写 1‑20 个字符的昵称。')
    }
    return { username, usernameNormalized, password, displayName }
  }
  return { username, usernameNormalized, password }
}

function publicAccount(account) {
  if (!account) return null
  return {
    accountId: account._id,
    username: account.username,
    displayName: account.displayName || account.username,
    role: account.role,
    status: account.status,
  }
}

function normalizeInviteCode(value) {
  return String(value || '').trim().toUpperCase()
}

function createAuthService({ repository, passwordHasher, clock = () => new Date().toISOString() }) {
  return {
    async registerStudent(openid, input) {
      const values = validateCredentials(input, { registration: true })
      if (await repository.findByUsername(values.usernameNormalized)) {
        throw new AppError('USERNAME_TAKEN', '这个账号已经被使用。')
      }
      const password = passwordHasher.hash(values.password)
      const account = await repository.createAccount({
        username: values.username,
        usernameNormalized: values.usernameNormalized,
        displayName: values.displayName,
        role: 'student',
        status: 'active',
        ...password,
        createdAt: clock(),
        updatedAt: clock(),
      })
      const bound = await repository.bindOpenid(account._id, openid)
      return publicAccount(bound || account)
    },

    async registerTeacher(openid, input) {
      const values = validateCredentials(input, { registration: true })
      const inviteCode = normalizeInviteCode(input && input.inviteCode)
      if (!/^[A-Z0-9-]{6,32}$/.test(inviteCode)) {
        throw new AppError('INVITE_INVALID', '教师邀请码不正确。')
      }
      if (await repository.findByUsername(values.usernameNormalized)) {
        throw new AppError('USERNAME_TAKEN', '这个账号已经被使用。')
      }
      const password = passwordHasher.hash(values.password)
      const result = await repository.createTeacherWithInvite({
        inviteCode,
        openid,
        usedAt: clock(),
        account: {
          username: values.username,
          usernameNormalized: values.usernameNormalized,
          displayName: values.displayName,
          role: 'teacher',
          status: 'active',
          ...password,
          createdAt: clock(),
          updatedAt: clock(),
        },
      })
      if (!result || result.status === 'invalid') {
        throw new AppError('INVITE_INVALID', '教师邀请码不正确。')
      }
      if (result.status === 'used') {
        throw new AppError('INVITE_USED', '这个教师邀请码已经使用过。')
      }
      if (result.status === 'expired') {
        throw new AppError('INVITE_EXPIRED', '这个教师邀请码已经过期。')
      }
      return publicAccount(result.account)
    },

    async login(openid, input) {
      const values = validateCredentials(input)
      const account = await repository.findByUsername(values.usernameNormalized)
      if (!account || !passwordHasher.verify(values.password, account)) {
        throw new AppError('INVALID_CREDENTIALS', '账号或密码不正确。')
      }
      if (account.status !== 'active') {
        throw new AppError('ACCOUNT_DISABLED', '这个账号已停用，请联系管理人员。')
      }
      const bound = await repository.bindOpenid(account._id, openid)
      return publicAccount(bound || account)
    },

    async getSession(openid) {
      const account = await repository.findByOpenid(openid)
      if (!account || account.status !== 'active') return null
      return publicAccount(account)
    },

    async logout(openid) {
      await repository.unbindOpenid(openid)
      return { loggedOut: true }
    },
  }
}

module.exports = { createAuthService, normalizeInviteCode, normalizeUsername, publicAccount }
