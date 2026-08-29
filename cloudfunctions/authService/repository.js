const crypto = require('node:crypto')

function hashInviteCode(value) {
  return crypto.createHash('sha256').update(String(value || '')).digest('hex')
}

function createAuthRepository(db) {
  const accounts = db.collection('accounts')
  const command = db.command

  async function findByUsername(usernameNormalized) {
    const result = await accounts.where({ usernameNormalized }).limit(1).get()
    return result.data[0] || null
  }

  async function findByOpenid(openid) {
    const result = await accounts.where({ openid }).limit(1).get()
    return result.data[0] || null
  }

  return {
    findByUsername,
    findByOpenid,

    async createAccount(account) {
      const result = await accounts.add({ data: account })
      return { _id: result._id, ...account }
    },

    async bindOpenid(accountId, openid) {
      const current = await findByOpenid(openid)
      if (current && current._id !== accountId) {
        await accounts.doc(current._id).update({ data: { openid: command.remove() } })
      }
      await accounts.doc(accountId).update({ data: { openid, updatedAt: db.serverDate() } })
      const result = await accounts.doc(accountId).get()
      return result.data
    },

    async unbindOpenid(openid) {
      const account = await findByOpenid(openid)
      if (account) await accounts.doc(account._id).update({ data: { openid: command.remove() } })
    },

    async createTeacherWithInvite({ inviteCode, account, openid, usedAt }) {
      const codeHash = hashInviteCode(inviteCode)
      return db.runTransaction(async (transaction) => {
        const txInvites = transaction.collection('teacherInvites')
        const txAccounts = transaction.collection('accounts')
        const result = await txInvites.where({ codeHash }).limit(1).get()
        const invite = result.data[0]
        if (!invite) return { status: 'invalid' }
        if (invite.status === 'used' || invite.usedAt) return { status: 'used' }
        const expiresAt = invite.expiresAt && new Date(invite.expiresAt).getTime()
        const usedAtTime = new Date(usedAt).getTime()
        if (expiresAt && Number.isFinite(usedAtTime) && expiresAt <= usedAtTime) {
          return { status: 'expired' }
        }
        const record = { ...account, openid }
        const created = await txAccounts.add({ data: record })
        await txInvites.doc(invite._id).update({
          data: {
            status: 'used',
            usedBy: created._id,
            usedAt,
          },
        })
        return { status: 'ok', account: { _id: created._id, ...record } }
      })
    },
  }
}

module.exports = { createAuthRepository, hashInviteCode }
