const assert = require('node:assert/strict')
const test = require('node:test')

const {
  startRecording,
  updateCancelGesture,
  finishRecording,
  applyTranscription,
} = require('../../miniprogram/utils/recorder-state')

test('marks an upward gesture over 60 pixels as cancelled', () => {
  const started = startRecording({ inputMode: 'voice' }, 1000, 500)
  const moved = updateCancelGesture(started, 420)

  assert.equal(moved.cancelled, true)
})

test('rejects a recording shorter than 800 milliseconds', () => {
  const started = startRecording({ inputMode: 'voice' }, 1000, 500)
  const result = finishRecording(started, 1700)

  assert.equal(result.outcome, 'too_short')
  assert.equal(result.durationMs, 700)
})

test('keeps an upward-cancelled recording out of upload flow', () => {
  const started = startRecording({ inputMode: 'voice' }, 1000, 500)
  const cancelled = updateCancelGesture(started, 400)

  assert.equal(finishRecording(cancelled, 3000).outcome, 'cancelled')
})

test('transcription fills the text draft and never requests automatic send', () => {
  const result = applyTranscription({ inputMode: 'voice', transcribing: true, draft: '' }, '  其实我今天挺烦的。 ')

  assert.equal(result.inputMode, 'text')
  assert.equal(result.draft, '其实我今天挺烦的。')
  assert.equal(result.transcribing, false)
  assert.equal(result.shouldSend, false)
})

