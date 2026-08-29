const cloud = require('wx-server-sdk')
const { requireOpenId } = require('./lib/identity')
const { toPublicError } = require('./lib/errors')
const { createPasswordHasher } = require('./password')
const { createAuthRepository } = require('./repository')
const { createAuthService } = require('./service')
const { createDatabaseBootstrap } = require('./database-bootstrap')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const ensureDatabase = createDatabaseBootstrap(db)
const service = createAuthService({
  repository: createAuthRepository(db),
  passwordHasher: createPasswordHasher(),
  // 邀请码过期判断需要可比较的 ISO 时间；CloudBase serverDate 是数据库指令对象。
  clock: () => new Date().toISOString(),
})

exports.main = async (event = {}) => {
  try {
    await ensureDatabase()
    const openid = requireOpenId(() => cloud.getWXContext())
    let data
    if (event.action === 'login') data = await service.login(openid, event)
    else if (event.action === 'registerStudent') data = await service.registerStudent(openid, event)
    else if (event.action === 'registerTeacher') data = await service.registerTeacher(openid, event)
    else if (event.action === 'getSession') data = await service.getSession(openid)
    else if (event.action === 'logout') data = await service.logout(openid)
    else return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的账号操作。' } }
    return { ok: true, data }
  } catch (error) {
    console.error('authService failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
