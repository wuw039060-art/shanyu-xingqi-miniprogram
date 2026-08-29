function createFamilyLetterRepository(db) {
  const accounts = db.collection('accounts')
  const letters = db.collection('familyLetters')
  return {
    async findSession(openid) { const result = await accounts.where({ openid, status: 'active' }).limit(1).get(); const account = result.data[0]; return account ? { accountId: account._id, role: account.role } : null },
    async listByStudent(studentId) { const result = await letters.where({ studentId }).orderBy('updatedAt', 'desc').limit(50).get(); return result.data },
    async findOwned(studentId, letterId) { try { const result = await letters.doc(letterId).get(); return result.data?.studentId === studentId ? result.data : null } catch (_) { return null } },
    async saveDraft(studentId, letterId, data) { if (letterId) { await letters.doc(letterId).update({ data }); return { _id: letterId, studentId, ...data } } const record = { studentId, ...data }; const result = await letters.add({ data: record }); return { _id: result._id, ...record } },
    async update(letterId, data) { await letters.doc(letterId).update({ data }); return { _id: letterId, ...data } },
    async findByTokenHash(shareTokenHash) { const result = await letters.where({ shareTokenHash, status: 'confirmed' }).limit(1).get(); return result.data[0] || null },
    async markOpened(letterId, data) { await letters.doc(letterId).update({ data }); return { _id: letterId, ...data } },
  }
}
module.exports = { createFamilyLetterRepository }
