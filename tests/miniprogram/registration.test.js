const assert = require('node:assert/strict')
const test = require('node:test')

const { buildRegistrationRequest } = require('../../miniprogram/utils/registration')

test('student registration never forwards teacher invite fields', () => {
  assert.deepEqual(buildRegistrationRequest('student', {
    username: 'student01', password: 'safe-pass', displayName: '小雨', inviteCode: 'SECRET',
  }), {
    action: 'registerStudent', username: 'student01', password: 'safe-pass', displayName: '小雨',
  })
})

test('teacher registration forwards invite code to the protected action', () => {
  assert.deepEqual(buildRegistrationRequest('teacher', {
    username: 'teacher01', password: 'safe-pass', displayName: '王老师', inviteCode: 'TEACH-2026',
  }), {
    action: 'registerTeacher', username: 'teacher01', password: 'safe-pass', displayName: '王老师', inviteCode: 'TEACH-2026',
  })
})
