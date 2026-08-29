const assert = require('node:assert/strict')
const test = require('node:test')

const {
  beginSending,
  completeSending,
  failSending,
  findPersistedExchange,
} = require('../../miniprogram/utils/message-state')

test('beginSending clears the visible draft while keeping a recoverable copy', () => {
  const state = beginSending({ draft: '今天有点烦', messages: [], sending: false }, {
    content: '今天有点烦',
    type: 'text',
    clientMessageId: 'client-1',
  })

  assert.equal(state.draft, '')
  assert.equal(state.pending.content, '今天有点烦')
  assert.equal(state.sending, true)
  assert.equal(state.hasMessages, true)
  assert.deepEqual(state.messages.map((message) => ({
    id: message._id,
    role: message.role,
    content: message.content,
    pending: message.pending,
  })), [{
    id: 'local-client-1',
    role: 'user',
    content: '今天有点烦',
    pending: true,
  }])
})

test('failSending restores unsent text for retry', () => {
  const started = beginSending({ draft: '别丢掉这句话', messages: [], sending: false }, {
    content: '别丢掉这句话',
    type: 'text',
    clientMessageId: 'client-2',
  })

  const failed = failSending(started, '网络好像有点慢')

  assert.equal(failed.draft, '别丢掉这句话')
  assert.equal(failed.sending, false)
  assert.equal(failed.errorMessage, '网络好像有点慢')
  assert.deepEqual(failed.messages, [])
  assert.equal(failed.hasMessages, false)
})

test('completeSending merges the persisted exchange only once', () => {
  const started = beginSending({ draft: '你好', messages: [], sending: false }, {
    content: '你好',
    type: 'text',
    clientMessageId: 'client-3',
  })
  const exchange = {
    userMessage: { _id: 'message-1', role: 'user', content: '你好' },
    assistantMessage: { _id: 'message-2', role: 'assistant', content: '你好呀' },
  }

  const once = completeSending(started, exchange)
  const twice = completeSending(once, exchange)

  assert.deepEqual(twice.messages.map((message) => message._id), ['message-1', 'message-2'])
  assert.equal(twice.pending, null)
  assert.equal(twice.sending, false)
})

test('recovers an exchange that was persisted before a client timeout', () => {
  const exchange = findPersistedExchange([
    { _id: 'user-1', role: 'user', clientMessageId: 'client-timeout', content: '你好' },
    { _id: 'assistant-1', role: 'assistant', replyToMessageId: 'user-1', content: '你好呀' },
  ], { clientMessageId: 'client-timeout' })

  assert.equal(exchange.userMessage._id, 'user-1')
  assert.equal(exchange.assistantMessage._id, 'assistant-1')
  assert.equal(findPersistedExchange([], { clientMessageId: 'missing' }), null)
})
