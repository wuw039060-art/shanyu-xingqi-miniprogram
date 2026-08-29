class AppError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AppError'
    this.code = code
  }
}

function toPublicError(error) {
  if (error instanceof AppError) {
    return { ok: false, error: { code: error.code, message: error.message } }
  }
  return {
    ok: false,
    error: { code: 'INTERNAL_ERROR', message: '预警服务暂时不可用，请稍后再试。' },
  }
}

module.exports = { AppError, toPublicError }
