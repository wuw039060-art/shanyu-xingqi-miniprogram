const cloud = require('wx-server-sdk')
const { AppError, toPublicError } = require('./lib/errors')
const { createMemoryRepository } = require('./repository')
const { createMemoryService } = require('./service')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const repository = createMemoryRepository(db)
const service = createMemoryService({ repository, clock: () => db.serverDate() })

exports.main = async (event = {}) => {
  try {
    const context = cloud.getWXContext()
    const session = context && context.OPENID ? await repository.findSession(context.OPENID) : null
    if (!session) throw new AppError('UNAUTHENTICATED', '请先使用学生账号登录。')
    let data
    if (event.action === 'listMemories') data = await service.listMemories(session.accountId)
    else if (event.action === 'deleteMemory') data = await service.deleteMemory(session.accountId, event.memoryId)
    else return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的记忆操作。' } }
    return { ok: true, data }
  } catch (error) {
    console.error('memoryService failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
