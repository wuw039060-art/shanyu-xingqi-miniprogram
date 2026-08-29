const assert = require('node:assert/strict')
const test = require('node:test')

const { getAccountRoute } = require('../../miniprogram/utils/account-route')

test('teachers always enter the teacher dashboard', () => {
  assert.deepEqual(getAccountRoute({ role: 'teacher' }), {
    method: 'reLaunch',
    url: '/pages/teacher-dashboard/teacher-dashboard',
  })
})

test('project administrators enter the admin dashboard', () => {
  assert.deepEqual(getAccountRoute({ role: 'project_admin' }), {
    method: 'reLaunch',
    url: '/pages/admin-dashboard/admin-dashboard',
  })
})

test('students with and without a profile follow different routes', () => {
  assert.deepEqual(getAccountRoute({ role: 'student' }, false), {
    method: 'redirectTo',
    url: '/pages/onboarding/onboarding',
  })
  assert.deepEqual(getAccountRoute({ role: 'student' }, true), {
    method: 'switchTab',
    url: '/pages/chat/chat',
  })
})
