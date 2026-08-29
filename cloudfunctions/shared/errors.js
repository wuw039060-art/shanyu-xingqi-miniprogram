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
    return {
      ok: false,
      error: {
        code: error.code,
        message: error.message,
      },
    }
  }

  return {
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: '小星刚刚走神了，请稍后再试。',
    },
  }
}

module.exports = {
  AppError,
  toPublicError,
}
