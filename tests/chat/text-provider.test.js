const assert = require('node:assert/strict')
const test = require('node:test')

const { createTextProvider } = require('../../cloudfunctions/chatService/providers/text/openai-compatible')

test('sends OpenAI-compatible request with server configuration', async () => {
  let captured
  const provider = createTextProvider({
    baseUrl: 'https://api.deepseek.com/',
    apiKey: 'server-only-key',
    modelName: 'deepseek-v4-flash',
    fetchImpl: async (url, options) => {
      captured = { url, options, body: JSON.parse(options.body) }
      return {
        ok: true,
        async json() {
          return { choices: [{ message: { content: '你好呀，今天过得怎么样？' } }] }
        },
      }
    },
  })

  const reply = await provider.reply([{ role: 'user', content: '你好' }])

  assert.equal(reply, '你好呀，今天过得怎么样？')
  assert.equal(captured.url, 'https://api.deepseek.com/chat/completions')
  assert.equal(captured.options.headers.Authorization, 'Bearer server-only-key')
  assert.equal(captured.body.model, 'deepseek-v4-flash')
  assert.equal(captured.body.stream, false)
})

test('rejects malformed model response without exposing response data', async () => {
  const provider = createTextProvider({
    baseUrl: 'https://api.deepseek.com',
    apiKey: 'server-only-key',
    modelName: 'deepseek-v4-flash',
    fetchImpl: async () => ({ ok: true, async json() { return { choices: [] } } }),
  })

  await assert.rejects(
    () => provider.reply([{ role: 'user', content: '你好' }]),
    (error) => error.code === 'MODEL_BAD_RESPONSE',
  )
})

test('rejects missing API configuration before making a request', () => {
  assert.throws(
    () => createTextProvider({ baseUrl: '', apiKey: '', modelName: '' }),
    (error) => error.code === 'MODEL_NOT_CONFIGURED',
  )
})

test('loads node-fetch when Node 16 has no global fetch', async () => {
  let fallbackCalls = 0
  const provider = createTextProvider({
    baseUrl: 'https://api.deepseek.com',
    apiKey: 'server-only-key',
    modelName: 'deepseek-v4-flash',
    fetchImpl: null,
    loadFetch() {
      return async () => {
        fallbackCalls += 1
        return { ok: true, async json() { return { choices: [{ message: { content: '兼容正常' } }] } } }
      }
    },
  })

  assert.equal(await provider.reply([{ role: 'user', content: '你好' }]), '兼容正常')
  assert.equal(fallbackCalls, 1)
})
