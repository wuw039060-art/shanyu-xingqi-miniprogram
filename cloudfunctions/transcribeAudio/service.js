const crypto = require('node:crypto')
const { AppError } = require('./lib/errors')

function defaultHashOpenid(openid) {
  return crypto.createHash('sha256').update(openid).digest('hex').slice(0, 20)
}

function createTranscribeService({ storage, provider, hashOpenid = defaultHashOpenid }) {
  return {
    prepareUpload(openid, requestId) {
      if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(requestId)) {
        throw new AppError('INVALID_REQUEST_ID', '录音标识无效，请重试。')
      }
      return { cloudPath: `temp/asr/${hashOpenid(openid)}/${requestId}.mp3` }
    },

    async transcribe(openid, fileId) {
      const ownerPrefix = `/temp/asr/${hashOpenid(openid)}/`
      if (typeof fileId !== 'string' || !fileId.includes(ownerPrefix)) {
        throw new AppError('AUDIO_NOT_OWNED', '无法访问这段录音。')
      }

      try {
        const url = await storage.getTemporaryUrl(fileId)
        return await provider.transcribe(url, { format: 'mp3', sampleRate: 16000 })
      } finally {
        try {
          await storage.delete(fileId)
        } catch (error) {
          // 临时文件删除失败不覆盖识别结果，后续由云存储生命周期规则兜底。
        }
      }
    },
  }
}

module.exports = { createTranscribeService }
