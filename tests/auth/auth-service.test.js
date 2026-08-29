const assert = require('node:assert/strict')
const test = require('node:test')

const { createAuthService } = require('../../cloudfunctions/authService/service')
const { AppError, toPublicError } = require('../../cloudfunctions/authService/lib/errors')

function createRepository(seed = [], inviteResult = null) {
  const accounts = new Map(seed.map((account) => [account.usernameNormalized, { ...account }]))
  return {
    async findByUsername(username) { return accounts.get(username) || null },
    async findByOpenid(openid) { return [...accounts.values()].find((item) => item.openid === openid) || null },
    async createAccount(account) {
      const stored = { _id: `account-${accounts.size + 1}`, ...account }
      accounts.set(account.usernameNormalized, stored)
      return stored
    },
    async bindOpenid(accountId, openid) {
      for (const account of accounts.values()) {
        if (account.openid === openid) delete account.openid
        if (account._id === accountId) account.openid = openid
      }
      return [...accounts.values()].find((item) => item._id === accountId)
    },
    async unbindOpenid(openid) {
      const account = [...accounts.values()].find((item) => item.openid === openid)
      if (account) delete account.openid
    },
    async createTeacherWithInvite({ inviteCode, account, openid }) {
      if (inviteResult && inviteResult.status !== 'ok') return inviteResult
      assert.equal(inviteCode, 'TEACH-2026')
      const stored = { _id: `account-${accounts.size + 1}`, ...account, openid }
      accounts.set(account.usernameNormalized, stored)
      return { status: 'ok', account: stored }
    },
  }
}

const passwordHasher = {
  hash(password) { return { passwordHash: `hash:${password}`, passwordSalt: 'salt' } },
  verify(password, account) { return account.passwordHash === `hash:${password}` },
}

test('student registration never accepts a client-selected teacher role', async () => {
  const service = createAuthService({ repository: createRepository(), passwordHasher })

  const account = await service.registerStudent('wx-student', {
    username: 'XiaoYu',
    password: 'safe-pass-123',
    displayName: '小雨',
    role: 'teacher',
  })

  assert.equal(account.role, 'student')
  assert.equal(account.username, 'XiaoYu')
  assert.equal(account.passwordHash, undefined)
})

test('login validates password, binds WeChat openid and returns a public session', async () => {
  const repository = createRepository([{
    _id: 'teacher-1',
    username: 'teacher01',
    usernameNormalized: 'teacher01',
    passwordHash: 'hash:correct-pass',
    passwordSalt: 'salt',
    role: 'teacher',
    displayName: '王老师',
    status: 'active',
  }])
  const service = createAuthService({ repository, passwordHasher })

  await assert.rejects(
    () => service.login('wx-teacher', { username: 'teacher01', password: 'wrong-pass' }),
    (error) => error.code === 'INVALID_CREDENTIALS',
  )
  const session = await service.login('wx-teacher', {
    username: 'teacher01',
    password: 'correct-pass',
  })

  assert.equal(session.role, 'teacher')
  assert.equal(session.displayName, '王老师')
  assert.equal(session.passwordHash, undefined)
  assert.equal((await service.getSession('wx-teacher')).accountId, 'teacher-1')
})

test('inactive accounts cannot log in', async () => {
  const service = createAuthService({
    repository: createRepository([{
      _id: 'student-1', username: 'student01', usernameNormalized: 'student01',
      passwordHash: 'hash:correct-pass', role: 'student', status: 'disabled',
    }]),
    passwordHasher,
  })

  await assert.rejects(
    () => service.login('wx-student', { username: 'student01', password: 'correct-pass' }),
    (error) => error.code === 'ACCOUNT_DISABLED',
  )
})

test('teacher registration requires and consumes a one-time invite', async () => {
  const service = createAuthService({ repository: createRepository(), passwordHasher })

  const account = await service.registerTeacher('wx-teacher', {
    username: 'teacher02',
    password: 'safe-pass-123',
    displayName: '李老师',
    inviteCode: ' teach-2026 ',
    role: 'project_admin',
  })

  assert.equal(account.role, 'teacher')
  assert.equal(account.displayName, '李老师')
  assert.equal(account.passwordHash, undefined)
})

for (const [status, code] of [
  ['invalid', 'INVITE_INVALID'],
  ['used', 'INVITE_USED'],
  ['expired', 'INVITE_EXPIRED'],
]) {
  test(`teacher registration rejects ${status} invite`, async () => {
    const service = createAuthService({
      repository: createRepository([], { status }),
      passwordHasher,
    })

    await assert.rejects(
      () => service.registerTeacher('wx-teacher', {
        username: 'teacher02',
        password: 'safe-pass-123',
        displayName: '李老师',
        inviteCode: 'TEACH-2026',
      }),
      (error) => error.code === code,
    )
  })
}

test('teacher invite errors remain actionable at the login page', () => {
  for (const code of ['INVITE_INVALID', 'INVITE_USED', 'INVITE_EXPIRED']) {
    const result = toPublicError(new AppError(code, '邀请码错误说明'))
    assert.equal(result.error.code, code)
    assert.equal(result.error.message, '邀请码错误说明')
  }
})
