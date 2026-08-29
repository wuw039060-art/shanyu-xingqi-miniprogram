const { AppError } = require('./lib/errors')
const { validateMessage } = require('./lib/validation')
const { buildContext } = require('./context/build-context')
const { classifyImmediateRisk, getSafetyReply, buildCrisisAssessment, isActiveCrisisFollowup } = require('./safety/policy')
const { XIAOXING_SYSTEM_PROMPT } = require('./prompts/xiaoxing-system')
const { MEMORY_TRIGGER_MESSAGE_COUNT } = require('./memory/extractor')

function createChatService({
  repository,
  textProvider,
  clock = () => new Date().toISOString(),
  systemPrompt = XIAOXING_SYSTEM_PROMPT,
  modelName = 'deepseek-v4-flash',
  alertNotifier = null,
  riskClassifier = null,
  memoryExtractor = null,
  memoryTriggerMessageCount = MEMORY_TRIGGER_MESSAGE_COUNT,
  engagementTracker = null,
  activityClock = () => new Date().toISOString(),
}) {
  if (!repository || !textProvider) throw new TypeError('repository and textProvider are required')

  async function requireConversation(userId, conversationId) {
    const conversation = await repository.findConversation(userId, conversationId)
    if (!conversation) {
      throw new AppError('CONVERSATION_NOT_FOUND', '这段聊天不存在或已经无法访问。')
    }
    return conversation
  }

  return {
    async sendMessage(userId, input) {
      const messageInput = validateMessage(input)
      const existingExchange = await repository.findExchangeByClientId(
        userId,
        messageInput.clientMessageId,
      )
      if (existingExchange && existingExchange.assistantMessage) return existingExchange

      let conversation
      if (input.conversationId) {
        conversation = await requireConversation(userId, input.conversationId)
      } else {
        conversation = await repository.createConversation({
          userId,
          title: messageInput.content.slice(0, 20),
          status: 'active',
          createdAt: clock(),
          updatedAt: clock(),
          lastMessageAt: clock(),
          memoryLastProcessedSeq: 0,
          memoryPending: false,
        })
      }

      const userMessage = existingExchange?.userMessage || await repository.appendMessage({
        userId,
        conversationId: conversation._id,
        role: 'user',
        content: messageInput.content,
        type: messageInput.type,
        clientMessageId: messageInput.clientMessageId,
        safetyLevel: 'normal',
        createdAt: clock(),
      })

      const engagementPromise = engagementTracker
        ? engagementTracker.recordActivity({
          studentId: userId,
          conversationId: conversation._id,
          sourceMessageId: userMessage._id,
          occurredAt: activityClock(),
        }).catch(() => null)
        : Promise.resolve(null)

      const localRisk = classifyImmediateRisk(messageInput.content)
      let risk
      let replyText
      let safetyContext = []

      if (localRisk.level === 'immediate') {
        // 当前危险不等外部模型，先给已审核的安全回复。
        risk = localRisk
        safetyContext = await repository.listRecentMessages(userId, conversation._id, 8)
        replyText = getSafetyReply(risk, { currentMessage: messageInput.content, recentMessages: safetyContext })
      } else if (localRisk.level === 'high') {
        safetyContext = await repository.listRecentMessages(userId, conversation._id, 8)
        risk = riskClassifier
          ? await riskClassifier.classify({ message: messageInput.content, recentMessages: safetyContext })
          : localRisk
        replyText = getSafetyReply(risk, { currentMessage: messageInput.content, recentMessages: safetyContext })
      } else {
        const [recentMessages, memories] = await Promise.all([
          repository.listRecentMessages(userId, conversation._id, 16),
          repository.listRelevantMemories(userId, messageInput.content, 5),
        ])
        const context = buildContext({ systemPrompt, memories, messages: recentMessages })
        const riskPromise = riskClassifier
          ? riskClassifier.classify({
            message: messageInput.content,
            recentMessages: recentMessages.slice(-8),
          })
          : Promise.resolve(localRisk)
        const [classifiedRisk, generatedReply] = await Promise.all([
          riskPromise,
          textProvider.reply(context),
        ])
        safetyContext = recentMessages.slice(-8)
        risk = classifiedRisk.level === 'normal' && isActiveCrisisFollowup(messageInput.content, safetyContext)
          ? { level: 'immediate', type: 'self_harm', reason: '当前消息属于尚未解除的危机后续', confidence: 1 }
          : classifiedRisk
        replyText = risk.level === 'high' || risk.level === 'immediate'
          ? getSafetyReply(risk, { currentMessage: messageInput.content, recentMessages: safetyContext })
          : generatedReply
      }
      const useAuditedSafetyReply = risk.level === 'high' || risk.level === 'immediate'
      const riskAssessment = useAuditedSafetyReply
        ? buildCrisisAssessment({ risk, currentMessage: messageInput.content, recentMessages: safetyContext })
        : null

      const assistantMessage = await repository.appendMessage({
        userId,
        conversationId: conversation._id,
        role: 'assistant',
        content: replyText,
        type: 'text',
        replyToMessageId: userMessage._id,
        safetyLevel: risk.level,
        modelName: useAuditedSafetyReply ? 'audited-safety-reply' : modelName,
        createdAt: clock(),
      })

      if (risk.level !== 'normal' && alertNotifier) {
        try {
          await alertNotifier.notifyRiskAlert({
            studentId: userId,
            conversationId: conversation._id,
            sourceMessageId: userMessage._id,
            riskType: risk.type,
            riskLevel: risk.level,
            riskReason: risk.reason || '',
            riskConfidence: risk.confidence,
            riskAssessment,
            createdAt: assistantMessage.createdAt,
          })
        } catch (error) {
          // 预警发送失败不能阻止孩子获得已经审核的即时安全回复。
        }
      }

      const shouldExtractMemory = Boolean(
        memoryExtractor
        && assistantMessage.seq > 0
        && assistantMessage.seq % memoryTriggerMessageCount === 0,
      )
      await repository.updateConversation(userId, conversation._id, {
        lastMessageAt: assistantMessage.createdAt,
        lastMessagePreview: replyText.slice(0, 60),
        messageCount: assistantMessage.seq,
        memoryPending: shouldExtractMemory,
        updatedAt: clock(),
      })

      if (shouldExtractMemory) {
        try {
          const [memoryMessages, existingMemories] = await Promise.all([
            repository.listMessagesAfter(
              userId,
              conversation._id,
              conversation.memoryLastProcessedSeq || 0,
              24,
            ),
            repository.listMemoriesForExtraction(userId, 50),
          ])
          const candidates = await memoryExtractor.extract({
            messages: memoryMessages,
            existingMemories,
          })
          await repository.saveMemoryCandidates(userId, candidates, {
            conversationId: conversation._id,
            extractedAt: clock(),
          })
          await repository.updateConversation(userId, conversation._id, {
            memoryLastProcessedSeq: assistantMessage.seq,
            memoryPending: false,
            updatedAt: clock(),
          })
        } catch (error) {
          // 记忆整理失败不影响已生成的聊天回复，保留 pending 便于后续重试。
        }
      }

      await engagementPromise

      return {
        conversationId: conversation._id,
        userMessage,
        assistantMessage,
      }
    },

    async listConversations(userId) {
      return repository.listConversations(userId)
    },

    async getMessages(userId, input = {}) {
      if (!input.conversationId) {
        throw new AppError('CONVERSATION_REQUIRED', '缺少聊天标识。')
      }
      await requireConversation(userId, input.conversationId)
      return repository.listMessages(userId, input.conversationId, input.beforeSeq)
    },
  }
}

module.exports = { createChatService }
