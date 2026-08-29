const assert = require('node:assert/strict')
const test = require('node:test')

const {
  MEMORY_EXTRACTION_PROMPT,
  MEMORY_TRIGGER_MESSAGE_COUNT,
  createMemoryExtractor,
  parseMemoryResponse,
} = require('../../cloudfunctions/chatService/memory/extractor')

test('memory prompt is built in and defines strict child-safe extraction rules', () => {
  assert.equal(MEMORY_TRIGGER_MESSAGE_COUNT, 8)
  assert.match(MEMORY_EXTRACTION_PROMPT, /不得从 AI 回复中提取/)
  assert.match(MEMORY_EXTRACTION_PROMPT, /密码/)
  assert.match(MEMORY_EXTRACTION_PROMPT, /JSON/)
})

test('parses valid memories and drops unsupported or unsafe-shaped items', () => {
  const result = parseMemoryResponse(JSON.stringify({
    memories: [
      { type: 'interest', content: '喜欢足球，平时踢守门员', importance: 4, keywords: ['足球', '守门员'], evidenceSeqs: [3] },
      { type: 'diagnosis', content: '用户有抑郁症', importance: 5 },
      { type: 'event', content: 'x', importance: 99 },
    ],
  }))

  assert.deepEqual(result, [{
    type: 'interest',
    content: '喜欢足球，平时踢守门员',
    importance: 4,
    keywords: ['足球', '守门员'],
    evidenceSeqs: [3],
  }])
})

test('extractor sends only the provided conversation evidence and returns structured candidates', async () => {
  let messagesSent
  const extractor = createMemoryExtractor({
    provider: {
      async reply(messages, options) {
        messagesSent = { messages, options }
        return '{"memories":[{"type":"person","content":"小明是最好的朋友","importance":4,"keywords":["小明"],"evidenceSeqs":[5]}]}'
      },
    },
  })

  const result = await extractor.extract({
    messages: [{ seq: 5, role: 'user', content: '小明是我最好的朋友' }],
    existingMemories: [],
  })

  assert.equal(result[0].type, 'person')
  assert.equal(messagesSent.messages[0].role, 'system')
  assert.equal(messagesSent.options.jsonMode, true)
})
