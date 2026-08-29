const cloud = require('wx-server-sdk')
const { AppError, toPublicError } = require('./lib/errors')
const { createFamilyLetterRepository } = require('./repository')
const { createFamilyLetterService } = require('./service')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const repository = createFamilyLetterRepository(db)
const service = createFamilyLetterService({ repository, clock: () => new Date().toISOString() })
exports.main = async (event = {}) => {
  try {
    if (event.action === 'getShared') return { ok: true, data: await service.getShared(event.token) }
    const context = cloud.getWXContext()
    const session = context?.OPENID ? await repository.findSession(context.OPENID) : null
    if (!session) throw new AppError('UNAUTHENTICATED', '请先登录。')
    let data
    if (event.action === 'list') data = await service.list(session)
    else if (event.action === 'saveDraft') data = await service.saveDraft(session, event)
    else if (event.action === 'confirm') data = await service.confirm(session, event.letterId)
    else if (event.action === 'revoke') data = await service.revoke(session, event.letterId)
    else return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的家庭信箱操作。' } }
    return { ok: true, data }
  } catch (error) { console.error('familyLetterService failed', { code: error.code || 'INTERNAL_ERROR' }); return toPublicError(error) }
}
