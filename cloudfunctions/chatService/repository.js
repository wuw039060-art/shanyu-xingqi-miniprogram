const { isDuplicateMemory } = require('./memory/deduplicate')

function createChatRepository(db) {
  const conversations = db.collection('conversations')
  const messages = db.collection('messages')
  const memories = db.collection('memories')
  const engagementMetrics = db.collection('engagementMetrics')
  const alerts = db.collection('alerts')
  const command = db.command

  async function findConversation(userId, conversationId) {
    const result = await conversations.where({ _id: conversationId, userId }).limit(1).get()
    return result.data[0] || null
  }

  return {
    findConversation,

    async createConversation(input) {
      const result = await conversations.add({ data: input })
      return { _id: result._id, ...input, messageCount: 0 }
    },

    async findExchangeByClientId(userId, clientMessageId) {
      const userResult = await messages.where({ userId, clientMessageId }).limit(1).get()
      const userMessage = userResult.data[0]
      if (!userMessage) return null
      const assistantResult = await messages
        .where({ userId, replyToMessageId: userMessage._id })
        .limit(1)
        .get()
      return {
        conversationId: userMessage.conversationId,
        userMessage,
        assistantMessage: assistantResult.data[0] || null,
      }
    },

    async appendMessage(input) {
      const conversation = await findConversation(input.userId, input.conversationId)
      if (!conversation) return null
      const message = { ...input, seq: (conversation.messageCount || 0) + 1 }
      const result = await messages.add({ data: message })
      await conversations.doc(conversation._id).update({ data: { messageCount: message.seq } })
      return { _id: result._id, ...message }
    },

    async listRecentMessages(userId, conversationId, limit = 16) {
      const result = await messages
        .where({ userId, conversationId })
        .orderBy('seq', 'desc')
        .limit(limit)
        .get()
      return result.data.reverse()
    },

    async listRelevantMemories(userId, query, limit = 5) {
      const result = await memories
        .where({ userId, status: 'active' })
        .orderBy('importance', 'desc')
        .orderBy('updatedAt', 'desc')
        .limit(Math.max(limit * 3, 10))
        .get()
      const words = String(query).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
      return result.data
        .map((memory) => {
          const haystack = `${memory.content || ''} ${(memory.keywords || []).join(' ')}`.toLowerCase()
          const matches = words.filter((word) => word.length > 1 && haystack.includes(word)).length
          return { ...memory, _score: matches * 10 + (memory.importance || 0) }
        })
        .sort((left, right) => right._score - left._score)
        .slice(0, limit)
        .map(({ _score, ...memory }) => memory)
    },

    async listMessagesAfter(userId, conversationId, afterSeq = 0, limit = 24) {
      const result = await messages
        .where({ userId, conversationId, seq: command.gt(afterSeq) })
        .orderBy('seq', 'asc')
        .limit(limit)
        .get()
      return result.data
    },

    async listMemoriesForExtraction(userId, limit = 50) {
      const result = await memories
        .where({ userId, status: 'active' })
        .orderBy('importance', 'desc')
        .limit(limit)
        .get()
      return result.data
    },

    async saveMemoryCandidates(userId, candidates, source = {}) {
      if (!Array.isArray(candidates) || !candidates.length) return []
      const existingResult = await memories.where({ userId, status: 'active' }).limit(100).get()
      const existing = existingResult.data
      const saved = []

      for (const candidate of candidates.slice(0, 8)) {
        const duplicate = existing.find((memory) => isDuplicateMemory(memory, candidate))
        const record = {
          ...candidate,
          userId,
          status: 'active',
          sourceConversationId: source.conversationId || '',
          updatedAt: source.extractedAt,
        }
        if (duplicate) {
          const updates = {
            ...record,
            content: candidate.content.length > duplicate.content.length ? candidate.content : duplicate.content,
            importance: Math.max(candidate.importance || 1, duplicate.importance || 1),
            createdAt: duplicate.createdAt,
          }
          await memories.doc(duplicate._id).update({ data: updates })
          Object.assign(duplicate, updates)
          saved.push({ ...duplicate })
        } else {
          record.createdAt = source.extractedAt
          const result = await memories.add({ data: record })
          const created = { _id: result._id, ...record }
          existing.push(created)
          saved.push(created)
        }
      }
      return saved
    },

    async updateConversation(userId, conversationId, updates) {
      const conversation = await findConversation(userId, conversationId)
      if (!conversation) return null
      await conversations.doc(conversationId).update({ data: updates })
      return { ...conversation, ...updates }
    },

    async listConversations(userId) {
      const result = await conversations
        .where({ userId, status: command.neq('deleted') })
        .orderBy('lastMessageAt', 'desc')
        .limit(50)
        .get()
      return result.data
    },

    async listMessages(userId, conversationId, beforeSeq) {
      const where = { userId, conversationId }
      if (Number.isFinite(beforeSeq)) where.seq = command.lt(beforeSeq)
      const result = await messages.where(where).orderBy('seq', 'desc').limit(100).get()
      return result.data.reverse()
    },

    async findEngagementMetric(studentId, dateKey) {
      const result = await engagementMetrics.where({ studentId, dateKey }).limit(1).get()
      return result.data[0] || null
    },

    async saveEngagementMetric(metric) {
      if (metric._id) {
        const { _id, ...updates } = metric
        await engagementMetrics.doc(_id).update({ data: updates })
        return metric
      }
      const result = await engagementMetrics.add({ data: metric })
      return { _id: result._id, ...metric }
    },

    async hasActiveEscalatedEngagementAlert(studentId) {
      const result = await alerts.where({
        studentId,
        riskType: 'long_use',
        level: 'red',
        status: command.in(['open', 'pending', 'in_progress', 'watching']),
      }).limit(1).get()
      return result.data.length > 0
    },
  }
}

module.exports = { createChatRepository }
