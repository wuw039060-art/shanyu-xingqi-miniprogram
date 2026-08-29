const { AppError } = require('../../lib/errors')

function createTextProvider({
  baseUrl,
  apiKey,
  modelName,
  fetchImpl = globalThis.fetch,
  loadFetch = () => require('node-fetch'),
  timeoutMs = 15000,
  thinkingEnabled = false,
}) {
  let requestFetch = fetchImpl
  if (typeof requestFetch !== 'function') {
    const loaded = loadFetch()
    requestFetch = loaded && (loaded.default || loaded)
  }
  if (!baseUrl || !apiKey || !modelName || typeof requestFetch !== 'function') {
    throw new AppError('MODEL_NOT_CONFIGURED', '文本模型尚未配置。')
  }

  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`

  return {
    async reply(messages, options = {}) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)

      try {
        const body = {
          model: modelName,
          messages,
          stream: false,
          temperature: options.temperature ?? 0.8,
          max_tokens: options.maxTokens ?? 400,
        }
        if (thinkingEnabled) body.thinking = { type: 'enabled' }
        if (options.jsonMode) {
          body.response_format = { type: 'json_object' }
        }

        const response = await requestFetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new AppError('MODEL_REQUEST_FAILED', '网络好像有点慢，稍后再试一次。', {
            retryable: response.status >= 500,
          })
        }

        const payload = await response.json()
        const content = payload?.choices?.[0]?.message?.content
        if (typeof content !== 'string' || !content.trim()) {
          throw new AppError('MODEL_BAD_RESPONSE', '小星刚刚走神了，再试一次。')
        }
        return content.trim()
      } catch (error) {
        if (error && error.name === 'AbortError') {
          throw new AppError('MODEL_TIMEOUT', '网络好像有点慢，稍后再试一次。', { retryable: true })
        }
        throw error
      } finally {
        clearTimeout(timer)
      }
    },
  }
}

module.exports = { createTextProvider }
