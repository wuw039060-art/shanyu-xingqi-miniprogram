const { AppError } = require('../../lib/errors')

function createQwenAsrProvider({
  endpoint,
  apiKey,
  modelName = 'qwen3-asr-flash',
  fetchImpl = globalThis.fetch,
  loadFetch = () => require('node-fetch'),
  timeoutMs = 20000,
}) {
  let requestFetch = fetchImpl
  if (typeof requestFetch !== 'function') {
    const loaded = loadFetch()
    requestFetch = loaded && (loaded.default || loaded)
  }
  if (!endpoint || !apiKey || typeof requestFetch !== 'function') {
    throw new AppError('ASR_NOT_CONFIGURED', '语音识别服务尚未配置。')
  }

  return {
    async transcribe(audioUrl, options = {}) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const response = await requestFetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: modelName,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'input_audio', input_audio: { data: audioUrl } },
                ],
              },
            ],
            stream: false,
            asr_options: {
              language: options.language || 'zh',
              enable_itn: options.enableItn !== false,
            },
          }),
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new AppError('ASR_REQUEST_FAILED', '小星刚刚没听清，再说一次试试。', {
            retryable: response.status >= 500,
          })
        }

        const payload = await response.json()
        const text = payload?.choices?.[0]?.message?.content
        if (typeof text !== 'string' || !text.trim()) {
          throw new AppError('ASR_EMPTY_RESULT', '小星刚刚没听清，再说一次试试。')
        }

        return {
          text: text.trim(),
          durationSeconds: Number(payload?.usage?.audio_seconds ?? payload?.usage?.duration) || 0,
          requestId: payload?.request_id || payload?.id || '',
        }
      } catch (error) {
        if (error && error.name === 'AbortError') {
          throw new AppError('ASR_TIMEOUT', '语音识别有点慢，再试一次吧。', { retryable: true })
        }
        throw error
      } finally {
        clearTimeout(timer)
      }
    },
  }
}

module.exports = { createQwenAsrProvider }
