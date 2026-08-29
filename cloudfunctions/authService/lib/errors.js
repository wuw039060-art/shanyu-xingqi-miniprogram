class AppError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AppError'
    this.code = code
  }
}

function toPublicError(error) {
  const allowed = new Set([
    'VALIDATION_ERROR',
    'USERNAME_TAKEN',
    'INVALID_CREDENTIALS',
    'ACCOUNT_DISABLED',
    'INVITE_INVALID',
    'INVITE_USED',
    'INVITE_EXPIRED',
  ])
  const code = allowed.has(error.code) ? error.code : 'INTERNAL_ERROR'
  const message = allowed.has(error.code)
    ? error.message
    : '系统刚刚开了个小差，请稍后再试。'
  return { ok: false, error: { code, message } }
}

module.exports = { AppError, toPublicError }
