const crypto = require('node:crypto')

const KEY_LENGTH = 64

function createPasswordHasher() {
  return {
    hash(password) {
      const passwordSalt = crypto.randomBytes(16).toString('hex')
      const passwordHash = crypto.scryptSync(password, passwordSalt, KEY_LENGTH).toString('hex')
      return { passwordSalt, passwordHash, passwordAlgorithm: 'scrypt-v1' }
    },

    verify(password, account) {
      if (!account.passwordSalt || !account.passwordHash) return false
      const actual = crypto.scryptSync(password, account.passwordSalt, KEY_LENGTH)
      const expected = Buffer.from(account.passwordHash, 'hex')
      return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
    },
  }
}

module.exports = { createPasswordHasher }
