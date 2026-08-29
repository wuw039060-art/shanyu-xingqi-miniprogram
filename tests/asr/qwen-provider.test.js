const assert = require('node:assert/strict')
const test = require('node:test')

const { createQwenAsrProvider } = require('../../cloudfunctions/transcribeAudio/providers/asr/qwen')

test('sends short MP3 URL to Qwen non-streaming HTTP endpoint', async () => {
  let captured
  const provider = createQwenAsrProvider({
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    apiKey: 'server-asr-key',
    modelName: 'qwen3-asr-flash',
    fetchImpl: async (url, options) => {
      captured = { url, options, body: JSON.parse(options.body) }
      return {
        ok: true,
        async json() {
          return {
            choices: [{ message: { content: '其实我今天挺烦的。' } }],
            usage: { audio_seconds: 5 },
            request_id: 'req-1',
          }
        },
      }
    },
  })

  const result = await provider.transcribe('https://temp.example/voice.mp3')

  assert.equal(result.text, '其实我今天挺烦的。')
  assert.equal(result.durationSeconds, 5)
  assert.equal(captured.body.model, 'qwen3-asr-flash')
  assert.equal(
    captured.body.messages[0].content[0].input_audio.data,
    'https://temp.example/voice.mp3',
  )
  assert.deepEqual(captured.body.asr_options, { language: 'zh', enable_itn: true })
  assert.equal(captured.body.input, undefined)
  assert.equal(captured.body.parameters, undefined)
})

test('rejects a successful response with empty transcription', async () => {
  const provider = createQwenAsrProvider({
    endpoint: 'https://workspace.example/asr',
    apiKey: 'server-asr-key',
    modelName: 'qwen3-asr-flash',
    fetchImpl: async () => ({
      ok: true,
      async json() { return { choices: [{ message: { content: '  ' } }] } },
    }),
  })

  await assert.rejects(
    () => provider.transcribe('https://temp.example/voice.mp3'),
    (error) => error.code === 'ASR_EMPTY_RESULT',
  )
})

test('loads node-fetch when Node 16 has no global fetch', async () => {
  let fallbackCalls = 0
  const provider = createQwenAsrProvider({
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    apiKey: 'server-asr-key',
    fetchImpl: null,
    loadFetch() {
      return async () => {
        fallbackCalls += 1
        return { ok: true, async json() { return { choices: [{ message: { content: '今天很开心' } }] } } }
      }
    },
  })

  assert.equal((await provider.transcribe('https://temp.example/voice.mp3')).text, '今天很开心')
  assert.equal(fallbackCalls, 1)
})
