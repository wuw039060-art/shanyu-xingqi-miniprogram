const assert = require('node:assert/strict')
const test = require('node:test')

const { createTranscribeService } = require('../../cloudfunctions/transcribeAudio/service')

test('creates an upload path scoped to authenticated user hash', () => {
  const service = createTranscribeService({
    storage: {},
    provider: {},
    hashOpenid: () => 'owner-hash',
  })

  assert.deepEqual(service.prepareUpload('openid-1', 'request-123'), {
    cloudPath: 'temp/asr/owner-hash/request-123.mp3',
  })
})

test('rejects a cloud file outside authenticated user prefix', async () => {
  const service = createTranscribeService({
    storage: {},
    provider: {},
    hashOpenid: () => 'right-owner',
  })

  await assert.rejects(
    () => service.transcribe('openid-1', 'cloud://env/temp/asr/other-owner/voice.mp3'),
    (error) => error.code === 'AUDIO_NOT_OWNED',
  )
})

test('deletes temporary audio after successful transcription', async () => {
  const deleted = []
  const service = createTranscribeService({
    storage: {
      async getTemporaryUrl() { return 'https://temp.example/voice.mp3' },
      async delete(fileId) { deleted.push(fileId) },
    },
    provider: {
      async transcribe() { return { text: '今天挺开心', durationSeconds: 4 } },
    },
    hashOpenid: () => 'owner-hash',
  })
  const fileId = 'cloud://env/temp/asr/owner-hash/request-1.mp3'

  const result = await service.transcribe('openid-1', fileId)

  assert.equal(result.text, '今天挺开心')
  assert.deepEqual(deleted, [fileId])
})

test('still deletes temporary audio when provider fails', async () => {
  const deleted = []
  const service = createTranscribeService({
    storage: {
      async getTemporaryUrl() { return 'https://temp.example/voice.mp3' },
      async delete(fileId) { deleted.push(fileId) },
    },
    provider: {
      async transcribe() { throw Object.assign(new Error('failed'), { code: 'ASR_FAILED' }) },
    },
    hashOpenid: () => 'owner-hash',
  })
  const fileId = 'cloud://env/temp/asr/owner-hash/request-2.mp3'

  await assert.rejects(() => service.transcribe('openid-1', fileId))
  assert.deepEqual(deleted, [fileId])
})

