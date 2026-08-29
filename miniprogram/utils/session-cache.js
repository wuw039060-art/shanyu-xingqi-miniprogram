const SESSION_CACHE_KEY = 'publicAccountSession'

function isValidSession(session) {
  return Boolean(session
    && typeof session === 'object'
    && session.accountId
    && ['student', 'teacher', 'project_admin'].includes(session.role))
}

function createSessionCache(storage = wx) {
  return {
    read() {
      try {
        const session = storage.getStorageSync(SESSION_CACHE_KEY)
        return isValidSession(session) ? session : null
      } catch (_) {
        return null
      }
    },
    write(session) {
      if (!isValidSession(session)) return
      storage.setStorageSync(SESSION_CACHE_KEY, session)
    },
    clear() {
      storage.removeStorageSync(SESSION_CACHE_KEY)
    },
  }
}

module.exports = { SESSION_CACHE_KEY, createSessionCache, isValidSession }
