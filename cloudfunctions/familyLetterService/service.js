const crypto = require('node:crypto')
const { AppError } = require('./lib/errors')

function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex') }
function createFamilyLetterService({ repository, clock = () => new Date().toISOString(), tokenGenerator = () => crypto.randomBytes(24).toString('base64url') }) {
  function requireStudent(session) {
    if (!session) throw new AppError('UNAUTHENTICATED', '请先登录。')
    if (session.role !== 'student') throw new AppError('STUDENT_ONLY', '只有学生可以使用家庭信箱。')
    return session
  }
  function publicOwned(letter) {
    if (!letter) return letter
    const { shareTokenHash, ...safe } = letter
    return safe
  }
  return {
    async list(session) { const student = requireStudent(session); return (await repository.listByStudent(student.accountId)).map(publicOwned) },
    async saveDraft(session, input = {}) {
      const student = requireStudent(session)
      const content = String(input.content || '').trim().slice(0, 1200)
      if (!content) throw new AppError('VALIDATION_ERROR', '写下一点想对家人说的话吧。')
      const existing = input.letterId ? await repository.findOwned(student.accountId, input.letterId) : null
      if (input.letterId && !existing) throw new AppError('LETTER_NOT_FOUND', '这封信不存在。')
      if (existing?.status === 'confirmed') throw new AppError('LETTER_CONFIRMED', '这封信已经确认，如需修改请新写一封。')
      const now = clock()
      return publicOwned(await repository.saveDraft(student.accountId, input.letterId, { content, status: 'draft', createdAt: existing?.createdAt || now, updatedAt: now }))
    },
    async confirm(session, letterId) {
      const student = requireStudent(session)
      const letter = await repository.findOwned(student.accountId, letterId)
      if (!letter) throw new AppError('LETTER_NOT_FOUND', '这封信不存在。')
      if (!letter.content?.trim()) throw new AppError('VALIDATION_ERROR', '空白信件不能确认。')
      const token = tokenGenerator()
      const confirmedAt = clock()
      const expiresAt = new Date(new Date(confirmedAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
      const updated = await repository.update(letterId, { status: 'confirmed', shareTokenHash: hashToken(token), confirmedAt, expiresAt, openedAt: '', updatedAt: confirmedAt })
      return { ...publicOwned(updated), shareToken: token }
    },
    async revoke(session, letterId) {
      const student = requireStudent(session)
      const letter = await repository.findOwned(student.accountId, letterId)
      if (!letter) throw new AppError('LETTER_NOT_FOUND', '这封信不存在。')
      return publicOwned(await repository.update(letterId, { status: 'revoked', shareTokenHash: '', revokedAt: clock(), updatedAt: clock() }))
    },
    async getShared(token) {
      const normalized = String(token || '').trim()
      if (!normalized) throw new AppError('LETTER_NOT_FOUND', '这封信不存在或已停止分享。')
      const letter = await repository.findByTokenHash(hashToken(normalized))
      if (!letter || letter.status !== 'confirmed' || (letter.expiresAt && new Date(letter.expiresAt).getTime() <= Date.now())) throw new AppError('LETTER_NOT_FOUND', '这封信不存在、已到期或已停止分享。')
      if (!letter.openedAt && repository.markOpened) await repository.markOpened(letter._id, { openedAt: clock(), updatedAt: clock() })
      return { content: letter.content, confirmedAt: letter.confirmedAt }
    },
  }
}
module.exports = { createFamilyLetterService, hashToken }
