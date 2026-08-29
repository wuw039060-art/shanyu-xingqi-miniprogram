const cloud = require('wx-server-sdk')
const { AppError, toPublicError } = require('./lib/errors')
const { createAdminRepository } = require('./repository')
const { createAdminService } = require('./service')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const repository = createAdminRepository(db)
const service = createAdminService({ repository })

exports.main = async (event = {}) => {
  try {
    const context = cloud.getWXContext()
    if (!context || !context.OPENID) throw new AppError('UNAUTHENTICATED', '请先登录。')
    const session = await repository.findSession(context.OPENID)
    let data
    if (event.action === 'getDashboard') data = await service.getDashboard(session)
    else if (event.action === 'createTeacherInvite') data = await service.createTeacherInvite(session)
    else if (event.action === 'setNeedGroupStatus') data = await service.setNeedGroupStatus(session, event)
    else if (event.action === 'seedDemoData') data = await service.seedDemoData(session)
    else if (event.action === 'clearDemoData') data = await service.clearDemoData(session)
    else return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的管理操作。' } }
    return { ok: true, data }
  } catch (error) {
    console.error('adminService failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
