const cloud = require('wx-server-sdk')
const { requireOpenId } = require('./lib/identity')
const { AppError, toPublicError } = require('./lib/errors')
const { createTextProvider } = require('./providers/text/openai-compatible')
const { createChatRepository } = require('./repository')
const { createChatService } = require('./service')
const { createAlertNotifier } = require('./alerts/notifier')
const { createAlertRepository } = require('./alerts/repository')
const { createSubscribeMessenger } = require('./alerts/messenger')
const { createRiskClassifier } = require('./safety/classifier')
const { createMemoryExtractor } = require('./memory/extractor')
const { createEngagementTracker } = require('./engagement/tracker')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const chatRepository = createChatRepository(db)
const alertRepository = createAlertRepository(db)

const lazyTextProvider = {
  reply(messages, options) {
    const provider = createTextProvider({
      baseUrl: process.env.MODEL_BASE_URL || 'https://api.deepseek.com',
      apiKey: process.env.MODEL_API_KEY,
      modelName: process.env.MODEL_NAME || 'deepseek-v4-flash',
      timeoutMs: Number(process.env.MODEL_TIMEOUT_MS) || 15000,
      thinkingEnabled: process.env.MODEL_THINKING_ENABLED === 'true',
    })
    return provider.reply(messages, options)
  },
}

const alertNotifier = createAlertNotifier({
  repository: alertRepository,
  messenger: createSubscribeMessenger(cloud, {
    templateId: process.env.ALERT_TEMPLATE_ID,
    levelField: process.env.ALERT_FIELD_LEVEL,
    studentField: process.env.ALERT_FIELD_STUDENT,
    timeField: process.env.ALERT_FIELD_TIME,
    actionField: process.env.ALERT_FIELD_ACTION,
    miniprogramState: process.env.MINIPROGRAM_STATE || 'trial',
  }),
  clock: () => db.serverDate(),
})

const service = createChatService({
  repository: chatRepository,
  textProvider: lazyTextProvider,
  clock: () => db.serverDate(),
  modelName: process.env.MODEL_NAME || 'deepseek-v4-flash',
  alertNotifier,
  engagementTracker: createEngagementTracker({
    repository: chatRepository,
    notifier: alertNotifier,
    thresholdMinutes: Number(process.env.LONG_USE_THRESHOLD_MINUTES) || 120,
    minimumMessages: Number(process.env.LONG_USE_MINIMUM_MESSAGES) || 12,
    maxGapMinutes: Number(process.env.LONG_USE_MAX_GAP_MINUTES) || 5,
  }),
  activityClock: () => new Date().toISOString(),
  riskClassifier: createRiskClassifier({ provider: lazyTextProvider }),
  memoryExtractor: createMemoryExtractor({ provider: lazyTextProvider }),
})

exports.main = async (event = {}) => {
  try {
    const openid = requireOpenId(() => cloud.getWXContext())
    const accountResult = await db.collection('accounts').where({ openid, status: 'active' }).limit(1).get()
    const account = accountResult.data[0]
    if (!account) throw new AppError('UNAUTHENTICATED', '请先登录。')
    if (account.role !== 'student') throw new AppError('STUDENT_ONLY', '教师账号不能进入对话。')
    let data

    if (event.action === 'sendMessage') {
      data = await service.sendMessage(account._id, event)
    } else if (event.action === 'listConversations') {
      data = await service.listConversations(account._id)
    } else if (event.action === 'getMessages') {
      data = await service.getMessages(account._id, event)
    } else {
      return { ok: false, error: { code: 'UNKNOWN_ACTION', message: '不支持的聊天操作。' } }
    }

    return { ok: true, data }
  } catch (error) {
    console.error('chatService failed', {
      code: error.code || 'INTERNAL_ERROR',
      retryable: Boolean(error.retryable),
    })
    return toPublicError(error)
  }
}
