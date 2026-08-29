const assert = require('node:assert/strict')
const test = require('node:test')

const { buildContext } = require('../../cloudfunctions/chatService/context/build-context')

test('uses at most five memories and the latest sixteen messages', () => {
  const memories = Array.from({ length: 8 }, (_, index) => ({
    content: `记忆${index + 1}`,
    importance: 8 - index,
  }))
  const messages = Array.from({ length: 20 }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `消息${index + 1}`,
  }))

  const context = buildContext({
    systemPrompt: '你是小星。',
    memories,
    messages,
  })

  assert.equal(context.length, 17)
  assert.match(context[0].content, /记忆1/)
  assert.doesNotMatch(context[0].content, /记忆6/)
  assert.equal(context[1].content, '消息5')
  assert.equal(context.at(-1).content, '消息20')
})

test('does not add a memory section when no valid memory exists', () => {
  const context = buildContext({
    systemPrompt: '你是小星。',
    memories: [{ content: '' }, null],
    messages: [{ role: 'user', content: '你好' }],
  })

  assert.deepEqual(context, [
    { role: 'system', content: '你是小星。' },
    { role: 'user', content: '你好' },
  ])
})

