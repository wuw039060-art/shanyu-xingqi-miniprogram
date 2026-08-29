const cloud = require('wx-server-sdk')
const { requireOpenId } = require('./lib/identity')
const { AppError, toPublicError } = require('./lib/errors')
const { createAlertServiceRepository } = require('./repository')
const { createAlertService } = require('./service')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const service = createAlertService({
  repository: createAlertServiceRepository(db),
  clock: () => db.serverDate(),
})

exports.main = async (event = {}) => {
  try {
    const openid = requireOpenId(() => cloud.getWXContext())
    const accountResult = await db.collection('accounts').where({ openid, status: 'active' }).limit(1).get()
    const account = accountResult.data[0]
    if (!account) throw new AppError('UNAUTHENTICATED', '请先登录。')
    const session = { accountId: account._id, openid, role: account.role }
    let data
    if (event.action === 'getStatus') {
      data = await service.getStatus(session)
    } else if (event.action === 'registerRecipient') {
      data = await service.registerRecipient(session)
    } else if (event.action === 'listAlerts') {
      data = await service.listAlerts(session)
    } else if (event.action === 'createHelpRequest') {
      data = await service.createHelpRequest(session, event)
    } else {
      return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的预警操作。' } }
    }
    return { ok: true, data }
  } catch (error) {
    console.error('alertService failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
