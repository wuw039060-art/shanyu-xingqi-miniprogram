function beginSending(state, pending) {
  const optimisticMessage = {
    _id: `local-${pending.clientMessageId}`,
    role: 'user',
    content: pending.content,
    type: pending.type || 'text',
    clientMessageId: pending.clientMessageId,
    pending: true,
  }
  return {
    ...state,
    draft: '',
    messages: [...(state.messages || []), optimisticMessage],
    hasMessages: true,
    pending: { ...pending },
    sending: true,
    errorMessage: '',
  }
}

function mergeUnique(messages, additions) {
  const seen = new Set(messages.map((message) => message._id).filter(Boolean))
  const result = [...messages]
  for (const message of additions.filter(Boolean)) {
    if (!message._id || !seen.has(message._id)) {
      result.push(message)
      if (message._id) seen.add(message._id)
    }
  }
  return result
}

function completeSending(state, exchange) {
  const clientMessageId = state.pending && state.pending.clientMessageId
  const messagesWithoutOptimistic = (state.messages || []).filter((message) => (
    !message.pending || !clientMessageId || message.clientMessageId !== clientMessageId
  ))
  return {
    ...state,
    messages: mergeUnique(messagesWithoutOptimistic, [exchange.userMessage, exchange.assistantMessage]),
    hasMessages: true,
    pending: null,
    sending: false,
    errorMessage: '',
  }
}

function failSending(state, message) {
  const clientMessageId = state.pending && state.pending.clientMessageId
  const messages = (state.messages || []).filter((item) => (
    !item.pending || !clientMessageId || item.clientMessageId !== clientMessageId
  ))
  return {
    ...state,
    draft: (state.pending && state.pending.content) || state.draft || '',
    messages,
    hasMessages: messages.length > 0,
    pending: null,
    sending: false,
    errorMessage: message,
  }
}

function findPersistedExchange(messages, pending) {
  if (!pending || !pending.clientMessageId) return null
  const persistedMessages = messages || []
  const userMessage = persistedMessages.find((message) => (
    message.role === 'user' && message.clientMessageId === pending.clientMessageId
  ))
  if (!userMessage || !userMessage._id) return null
  const assistantMessage = persistedMessages.find((message) => (
    message.role === 'assistant' && message.replyToMessageId === userMessage._id
  ))
  return assistantMessage ? { userMessage, assistantMessage } : null
}

module.exports = { beginSending, completeSending, failSending, findPersistedExchange }
