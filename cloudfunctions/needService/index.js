const cloud = require('wx-server-sdk')
const { AppError, toPublicError } = require('./lib/errors')
const { createNeedRepository } = require('./repository')
const { createNeedService } = require('./service')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const repository = createNeedRepository(db)
const service = createNeedService({ repository, clock: () => db.serverDate() })

exports.main = async (event = {}) => {
  try {
    const context = cloud.getWXContext()
    if (!context || !context.OPENID) throw new AppError('UNAUTHENTICATED', '请先登录。')
    const session = await repository.findSession(context.OPENID)
    let data
    if (event.action === 'submit') data = await service.submit(session, event.need)
    else if (event.action === 'listMine') data = await service.listMine(session)
    else return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的需求操作。' } }
    return { ok: true, data }
  } catch (error) {
    console.error('needService failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
