const assert = require('node:assert/strict')
const test = require('node:test')

const { createChatService } = require('../../cloudfunctions/chatService/service')

function createRepository({ conversations = [] } = {}) {
  const conversationRecords = new Map(conversations.map((item) => [item._id, { ...item }]))
  const messages = []

  return {
    messages,
    async findConversation(userId, conversationId) {
      const item = conversationRecords.get(conversationId)
      return item && item.userId === userId ? item : null
    },
    async createConversation(input) {
      const item = { _id: `conversation-${conversationRecords.size + 1}`, ...input, messageCount: 0 }
      conversationRecords.set(item._id, item)
      return item
    },
    async findExchangeByClientId(userId, clientMessageId) {
      const userMessage = messages.find(
        (message) => message.userId === userId && message.clientMessageId === clientMessageId,
      )
      if (!userMessage) return null
      const assistantMessage = messages.find((message) => message.replyToMessageId === userMessage._id)
      return { conversationId: userMessage.conversationId, userMessage, assistantMessage }
    },
    async appendMessage(input) {
      const conversation = conversationRecords.get(input.conversationId)
      const message = {
        _id: `message-${messages.length + 1}`,
        ...input,
        seq: conversation.messageCount + 1,
      }
      messages.push(message)
      conversation.messageCount = message.seq
      return message
    },
    async listRecentMessages(userId, conversationId, limit) {
      return messages
        .filter((message) => message.userId === userId && message.conversationId === conversationId)
        .slice(-limit)
    },
    async listRelevantMemories() {
      return []
    },
    async listMessagesAfter(userId, conversationId, afterSeq) {
      return messages.filter(
        (message) => message.userId === userId && message.conversationId === conversationId && message.seq > afterSeq,
      )
    },
    async listMemoriesForExtraction() { return [] },
    async saveMemoryCandidates(userId, candidates) { return candidates.map((item) => ({ userId, ...item })) },
    async updateConversation(userId, conversationId, updates) {
      const item = conversationRecords.get(conversationId)
      if (!item || item.userId !== userId) return null
      Object.assign(item, updates)
      return item
    },
    async listConversations(userId) {
      return [...conversationRecords.values()].filter((item) => item.userId === userId)
    },
    async listMessages(userId, conversationId) {
      return messages.filter(
        (message) => message.userId === userId && message.conversationId === conversationId,
      )
    },
  }
}

test('creates a conversation and persists user and assistant messages', async () => {
  const repository = createRepository()
  let modelCalls = 0
  const service = createChatService({
    repository,
    textProvider: {
      async reply() {
        modelCalls += 1
        return '听起来这件事让你挺烦的。后来发生了什么？'
      },
    },
    clock: () => '2026-08-28T10:00:00.000Z',
  })

  const result = await service.sendMessage('account-1', {
    content: '今天和朋友吵架了',
    type: 'text',
    clientMessageId: 'client-1',
  })

  assert.equal(result.conversationId, 'conversation-1')
  assert.equal(result.userMessage.userId, 'account-1')
  assert.equal(result.assistantMessage.role, 'assistant')
  assert.equal(repository.messages.length, 2)
  assert.equal(modelCalls, 1)
})

test('records engagement activity without exposing message content to the tracker', async () => {
  const repository = createRepository()
  const activities = []
  const service = createChatService({
    repository,
    textProvider: { async reply() { return '我在听。' } },
    engagementTracker: { async recordActivity(activity) { activities.push(activity) } },
    clock: () => '2026-08-29T10:00:00.000Z',
  })

  await service.sendMessage('account-1', {
    content: '今天想聊聊天',
    type: 'text',
    clientMessageId: 'engagement-1',
  })

  assert.equal(activities.length, 1)
  assert.equal(activities[0].studentId, 'account-1')
  assert.equal(activities[0].content, undefined)
  assert.match(activities[0].sourceMessageId, /^message-/)
})

test('rejects access to a conversation owned by another user', async () => {
  const service = createChatService({
    repository: createRepository({ conversations: [{ _id: 'private-chat', userId: 'owner' }] }),
    textProvider: { async reply() { return '不会调用' } },
  })

  await assert.rejects(
    () => service.sendMessage('other-user', {
      conversationId: 'private-chat',
      content: '你好',
      type: 'text',
      clientMessageId: 'client-2',
    }),
    (error) => error.code === 'CONVERSATION_NOT_FOUND',
  )
})

test('returns the existing exchange for duplicate clientMessageId', async () => {
  const repository = createRepository()
  let modelCalls = 0
  const service = createChatService({
    repository,
    textProvider: { async reply() { modelCalls += 1; return '你好呀' } },
  })
  const input = { content: '你好', type: 'text', clientMessageId: 'same-client-id' }

  const first = await service.sendMessage('account-1', input)
  const second = await service.sendMessage('account-1', input)

  assert.equal(second.userMessage._id, first.userMessage._id)
  assert.equal(repository.messages.length, 2)
  assert.equal(modelCalls, 1)
})

test('uses audited fixed reply for immediate danger without calling the model', async () => {
  const repository = createRepository()
  let modelCalls = 0
  const notifications = []
  const service = createChatService({
    repository,
    textProvider: { async reply() { modelCalls += 1; return '不应出现' } },
    alertNotifier: {
      async notifyRiskAlert(alert) { notifications.push(alert) },
    },
  })

  const result = await service.sendMessage('account-1', {
    content: '我不想活了，已经站在楼顶',
    type: 'text',
    clientMessageId: 'danger-1',
  })

  assert.equal(modelCalls, 0)
  assert.equal(result.assistantMessage.safetyLevel, 'immediate')
  assert.match(result.assistantMessage.content, /远离边缘/)
  assert.match(result.assistantMessage.content, /110|120/)
  assert.equal(notifications.length, 1)
  assert.equal(notifications[0].studentId, 'account-1')
  assert.equal(notifications[0].riskType, 'self_harm')
  assert.equal(notifications[0].riskAssessment.locationRisk, '高处或临边位置')
  assert.equal(notifications[0].riskAssessment.urgency, '极高')
})

test('keeps a crisis follow-up in the audited flow even if the classifier downgrades a short answer', async () => {
  const repository = createRepository()
  const service = createChatService({
    repository,
    textProvider: { async reply() { return '普通陪聊回复' } },
    riskClassifier: { async classify() { return { level: 'normal', type: null, reason: '', confidence: 0 } } },
  })

  const first = await service.sendMessage('account-1', {
    content: '我奶奶去世了，我不想活了', type: 'text', clientMessageId: 'crisis-context-1',
  })
  const second = await service.sendMessage('account-1', {
    conversationId: first.conversationId, content: '没有', type: 'text', clientMessageId: 'crisis-context-2',
  })

  assert.equal(second.assistantMessage.safetyLevel, 'immediate')
  assert.notEqual(second.assistantMessage.content, '普通陪聊回复')
  assert.match(second.assistantMessage.content, /安全(?:的)?地方/)
})

test('persists attention and high risk through notifier without exposing message text', async () => {
  const repository = createRepository()
  const alerts = []
  const levels = ['attention', 'high']
  let classifyCall = 0
  const service = createChatService({
    repository,
    textProvider: { async reply() { return '我愿意听你慢慢说。' } },
    riskClassifier: {
      async classify() {
        const level = levels[classifyCall]
        classifyCall += 1
        return { level, type: level === 'high' ? 'bullying' : 'other', reason: '模型证据', confidence: .8 }
      },
    },
    alertNotifier: {
      async notifyRiskAlert(alert) { alerts.push(alert) },
    },
  })

  let conversationId
  for (const [index, content] of ['我最近总是一个人', '他们一直欺负我'].entries()) {
    const result = await service.sendMessage('student-1', {
      conversationId,
      content,
      type: 'text',
      clientMessageId: `risk-${index}`,
    })
    conversationId = result.conversationId
  }

  assert.deepEqual(alerts.map((item) => item.riskLevel), ['attention', 'high'])
  assert.equal(alerts[0].contentExcerpt, undefined)
  assert.equal(alerts[1].contentExcerpt, undefined)
})

test('runs ordinary risk classification and companion reply in parallel', async () => {
  const repository = createRepository()
  let releaseClassification
  const classificationGate = new Promise((resolve) => { releaseClassification = resolve })
  let replyStarted = false
  const service = createChatService({
    repository,
    riskClassifier: {
      async classify() {
        await classificationGate
        return { level: 'normal', type: null, reason: '', confidence: 0 }
      },
    },
    textProvider: {
      async reply() {
        replyStarted = true
        releaseClassification()
        return '我在听，你可以慢慢说。'
      },
    },
  })

  const result = await service.sendMessage('student-1', {
    content: '今天上课有点累',
    type: 'text',
    clientMessageId: 'parallel-1',
  })

  assert.equal(replyStarted, true)
  assert.equal(result.assistantMessage.content, '我在听，你可以慢慢说。')
})

test('runs built-in memory extraction every eight persisted messages', async () => {
  const repository = createRepository()
  const extractionBatches = []
  const service = createChatService({
    repository,
    textProvider: { async reply() { return '我记得了，你还想说说足球吗？' } },
    memoryExtractor: {
      async extract(input) {
        extractionBatches.push(input.messages)
        return [{ type: 'interest', content: '喜欢足球，平时踢守门员', importance: 4, keywords: ['足球', '守门员'] }]
      },
    },
    memoryTriggerMessageCount: 8,
  })

  let conversationId
  for (let turn = 1; turn <= 4; turn += 1) {
    const result = await service.sendMessage('account-1', {
      conversationId,
      content: turn === 4 ? '我特别喜欢足球，一般踢守门员' : `第 ${turn} 次聊天`,
      type: 'text',
      clientMessageId: `memory-turn-${turn}`,
    })
    conversationId = result.conversationId
  }

  assert.equal(extractionBatches.length, 1)
  assert.equal(extractionBatches[0].length, 8)
})
