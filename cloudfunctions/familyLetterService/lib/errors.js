class AppError extends Error {
  constructor(code, message) { super(message); this.code = code }
}
function toPublicError(error) {
  const known = error instanceof AppError
  return { ok: false, error: { code: known ? error.code : 'INTERNAL_ERROR', message: known ? error.message : '服务暂时开小差了，请稍后再试。' } }
}
module.exports = { AppError, toPublicError }
