const assert = require('node:assert/strict')
const test = require('node:test')
const { createFamilyLetterService } = require('../../cloudfunctions/familyLetterService/service')

function repositoryFixture() {
  const records = new Map()
  return {
    records,
    async listByStudent(studentId) { return [...records.values()].filter((item) => item.studentId === studentId) },
    async findOwned(studentId, letterId) { const item = records.get(letterId); return item?.studentId === studentId ? item : null },
    async saveDraft(studentId, letterId, data) { const id = letterId || 'letter-1'; const record = { _id: id, studentId, ...data }; records.set(id, record); return record },
    async update(letterId, data) { const record = { ...records.get(letterId), ...data }; records.set(letterId, record); return record },
    async findByTokenHash(tokenHash) { return [...records.values()].find((item) => item.shareTokenHash === tokenHash) || null },
  }
}

test('student saves a draft and must confirm before a family letter can be shared', async () => {
  const repository = repositoryFixture()
  const service = createFamilyLetterService({ repository, tokenGenerator: () => 'unguessable-token', clock: () => '2026-08-29T10:00:00.000Z' })
  const session = { accountId: 'student-1', role: 'student' }
  const draft = await service.saveDraft(session, { content: '妈妈，我最近学会了自己整理书包。' })
  assert.equal(draft.status, 'draft')
  const shared = await service.confirm(session, draft._id)
  assert.equal(shared.status, 'confirmed')
  assert.equal(shared.shareToken, 'unguessable-token')
  assert.equal(repository.records.get(draft._id).shareToken, undefined)
  const publicLetter = await service.getShared('unguessable-token')
  assert.equal(publicLetter.content, '妈妈，我最近学会了自己整理书包。')
  assert.equal(publicLetter.studentId, undefined)
})

test('student can revoke a shared family letter', async () => {
  const repository = repositoryFixture()
  const service = createFamilyLetterService({ repository, tokenGenerator: () => 'token-2' })
  const session = { accountId: 'student-1', role: 'student' }
  const draft = await service.saveDraft(session, { content: '想和家人分享的一句话。' })
  await service.confirm(session, draft._id)
  await service.revoke(session, draft._id)
  await assert.rejects(() => service.getShared('token-2'), (error) => error.code === 'LETTER_NOT_FOUND')
})
