const assert = require('node:assert/strict')
const test = require('node:test')

const {
  resolveMicrophonePermission,
  recorderErrorMessage,
} = require('../../miniprogram/utils/microphone-permission')

test('accepts an enabled mini-program microphone scope', () => {
  assert.equal(resolveMicrophonePermission({ scopeRecord: true, microphoneAuthorized: 'authorized' }), 'allowed')
  assert.equal(resolveMicrophonePermission({ scopeRecord: true }), 'allowed')
})

test('distinguishes system microphone denial from mini-program scope denial', () => {
  assert.equal(resolveMicrophonePermission({ scopeRecord: true, microphoneAuthorized: 'denied' }), 'system_denied')
  assert.equal(resolveMicrophonePermission({ scopeRecord: false, microphoneAuthorized: 'authorized' }), 'scope_denied')
  assert.equal(resolveMicrophonePermission({}), 'request')
})

test('turns recorder failures into actionable permission guidance', () => {
  assert.match(recorderErrorMessage({ errMsg: 'startRecord:fail system permission denied' }), /系统设置/)
  assert.match(recorderErrorMessage({ errMsg: 'authorize:fail auth deny' }), /小程序设置/)
  assert.match(recorderErrorMessage({ errMsg: 'privacy authorization required' }), /隐私保护/)
})
