class AppError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AppError'
    this.code = code
  }
}

function toPublicError(error) {
  const safeCodes = new Set(['UNAUTHENTICATED', 'TEACHER_ONLY', 'STUDENT_NOT_FOUND', 'ALERT_NOT_FOUND', 'ALERT_ACCESS_DENIED', 'VALIDATION_ERROR'])
  const safe = safeCodes.has(error.code)
  return {
    ok: false,
    error: {
      code: safe ? error.code : 'INTERNAL_ERROR',
      message: safe ? error.message : '系统刚刚开了个小差，请稍后再试。',
    },
  }
}

module.exports = { AppError, toPublicError }
