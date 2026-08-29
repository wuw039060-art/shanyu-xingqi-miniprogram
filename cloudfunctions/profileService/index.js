const cloud = require('wx-server-sdk')
const { requireOpenId } = require('./lib/identity')
const { AppError, toPublicError } = require('./lib/errors')
const { createUserRepository } = require('./repository')
const { createProfileService } = require('./service')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const service = createProfileService({
  repository: createUserRepository(db.collection('users')),
  clock: () => db.serverDate(),
})

exports.main = async (event = {}) => {
  try {
    const openid = requireOpenId(() => cloud.getWXContext())
    const accountResult = await db.collection('accounts').where({ openid, status: 'active' }).limit(1).get()
    const account = accountResult.data[0]
    if (!account) throw new AppError('UNAUTHENTICATED', '请先登录。')
    if (account.role !== 'student') throw new AppError('STUDENT_ONLY', '只有学生账号可以使用个人资料。')
    let data

    if (event.action === 'getProfile') {
      data = await service.getProfile(account._id)
    } else if (event.action === 'saveProfile') {
      data = await service.saveProfile(account._id, event.profile)
    } else {
      return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的资料操作。' } }
    }

    return { ok: true, data }
  } catch (error) {
    console.error('profileService failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
