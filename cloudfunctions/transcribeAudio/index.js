const cloud = require('wx-server-sdk')
const { requireOpenId } = require('./lib/identity')
const { AppError, toPublicError } = require('./lib/errors')
const { createQwenAsrProvider } = require('./providers/asr/qwen')
const { createTranscribeService } = require('./service')
const { createStorage } = require('./storage')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const lazyProvider = {
  transcribe(url, options) {
    const provider = createQwenAsrProvider({
      endpoint: process.env.ASR_BASE_URL,
      apiKey: process.env.ASR_API_KEY,
      modelName: process.env.ASR_MODEL || 'qwen3-asr-flash',
      timeoutMs: Number(process.env.ASR_TIMEOUT_MS) || 20000,
    })
    return provider.transcribe(url, options)
  },
}

const service = createTranscribeService({
  storage: createStorage(cloud),
  provider: lazyProvider,
})

exports.main = async (event = {}) => {
  try {
    const openid = requireOpenId(() => cloud.getWXContext())
    const accountResult = await db.collection('accounts').where({ openid, status: 'active' }).limit(1).get()
    const account = accountResult.data[0]
    if (!account) throw new AppError('UNAUTHENTICATED', '请先登录。')
    if (account.role !== 'student') throw new AppError('STUDENT_ONLY', '教师账号不需要语音对话。')
    let data
    if (event.action === 'prepareUpload') {
      data = service.prepareUpload(account._id, event.requestId)
    } else if (event.action === 'transcribe') {
      data = await service.transcribe(account._id, event.fileId)
    } else {
      return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的语音操作。' } }
    }
    return { ok: true, data }
  } catch (error) {
    console.error('transcribeAudio failed', { code: error.code || 'INTERNAL_ERROR' })
    return toPublicError(error)
  }
}
