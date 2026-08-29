const assert = require('node:assert/strict')
const test = require('node:test')

const { createProfileService } = require('../../cloudfunctions/profileService/service')

function createRepository(initial = []) {
  const records = new Map(initial.map((item) => [item.userId, { ...item }]))

  return {
    async findByUserId(userId) {
      return records.get(userId) || null
    },
    async create(profile) {
      records.set(profile.userId, { ...profile, _id: `user-${records.size + 1}` })
      return records.get(profile.userId)
    },
    async updateByUserId(userId, updates) {
      records.set(userId, { ...records.get(userId), ...updates })
      return records.get(userId)
    },
  }
}

test('saves profile under authenticated account id and ignores client identity', async () => {
  const service = createProfileService({
    repository: createRepository(),
    clock: () => '2026-08-28T10:00:00.000Z',
  })

  const result = await service.saveProfile('account-from-session', {
    nickname: '小雨',
    school: '山溪小学',
    grade: '五年级',
    openid: 'fake-client-openid',
  })

  assert.equal(result.userId, 'account-from-session')
  assert.equal(result.nickname, '小雨')
  assert.equal(result.ageTheme, 'primary_warm')
})

test('updates an existing profile without replacing createdAt', async () => {
  const service = createProfileService({
    repository: createRepository([
      {
        _id: 'user-1',
        userId: 'account-1',
        nickname: '小雨',
        grade: '五年级',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ]),
    clock: () => '2026-08-28T10:00:00.000Z',
  })

  const result = await service.saveProfile('account-1', {
    nickname: '小雨',
    school: '山溪小学',
    grade: '初一',
  })

  assert.equal(result.grade, '初一')
  assert.equal(result.createdAt, '2026-01-01T00:00:00.000Z')
  assert.equal(result.updatedAt, '2026-08-28T10:00:00.000Z')
})

test('rejects a grade outside the supported age bands', async () => {
  const service = createProfileService({ repository: createRepository() })
  await assert.rejects(
    () => service.saveProfile('account-1', { nickname: '小雨', school: '山溪小学', grade: '六年级' }),
    (error) => error.code === 'INVALID_PROFILE',
  )
})

test('returns null when authenticated user has not created a profile', async () => {
  const service = createProfileService({
    repository: createRepository(),
    clock: () => '2026-08-28T10:00:00.000Z',
  })

  assert.equal(await service.getProfile('openid-unknown'), null)
})
