class AppError extends Error {
  constructor(code, message, options = {}) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.retryable = Boolean(options.retryable)
  }
}

function toPublicError(error) {
  if (error instanceof AppError) {
    return { ok: false, error: { code: error.code, message: error.message } }
  }
  return {
    ok: false,
    error: { code: 'INTERNAL_ERROR', message: '小星刚刚没听清，再说一次试试。' },
  }
}

module.exports = { AppError, toPublicError }
