const cloud = require('wx-server-sdk')
const { AppError, toPublicError } = require('./lib/errors')
const { createTeacherRepository } = require('./repository')
const { createTeacherService } = require('./service')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const repository = createTeacherRepository(db)
const service = createTeacherService({ repository, clock: () => db.serverDate() })

exports.main = async (event = {}) => {
  try {
    const context = cloud.getWXContext()
    if (!context || !context.OPENID) throw new AppError('UNAUTHENTICATED', '请先登录。')
    const session = await repository.findSession(context.OPENID)
    let data
    if (event.action === 'getDashboard') data = await service.getDashboard(session)
    else if (event.action === 'addStudent') data = await service.addStudent(session, event.username)
    else if (event.action === 'removeStudent') data = await service.removeStudent(session, event.studentId)
    else if (event.action === 'acknowledgeAlert') data = await service.acknowledgeAlert(session, event.alertId)
    else if (event.action === 'startCare') data = await service.startCare(session, event.alertId)
    else if (event.action === 'addCareAction') data = await service.addCareAction(session, event.alertId, event)
    else if (event.action === 'setCareStatus') data = await service.setCareStatus(session, event.alertId, event.status)
    else if (event.action === 'getCareCase') data = await service.getCareCase(session, event.alertId)
    else return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的教师看板操作。' } }
    return { ok: true, data }
  } catch (error) {
    console.error('teacherService failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
