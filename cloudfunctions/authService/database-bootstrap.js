const REQUIRED_COLLECTIONS = Object.freeze([
  'accounts',
  'users',
  'teacherStudents',
  'conversations',
  'messages',
  'memories',
  'alerts',
  'alertRecipients',
  'teacherInvites',
  'studentNeeds',
  'engagementMetrics',
  'careActions',
  'familyLetters',
])

function isCollectionAlreadyPresent(error) {
  const code = String(error?.errCode ?? error?.code ?? '')
  const message = String(error?.errMsg ?? error?.message ?? '')
  return code === '-502005'
    || /collection.*(exist|already)|table.*exist|已存在/i.test(`${code} ${message}`)
}

function createDatabaseBootstrap(db, collectionNames = REQUIRED_COLLECTIONS) {
  let initialized

  return async function ensureDatabase() {
    if (initialized) return initialized

    initialized = Promise.all(collectionNames.map(async (name) => {
      try {
        await db.createCollection(name)
      } catch (error) {
        if (!isCollectionAlreadyPresent(error)) throw error
      }
    })).catch((error) => {
      initialized = undefined
      throw error
    })

    return initialized
  }
}

module.exports = {
  REQUIRED_COLLECTIONS,
  createDatabaseBootstrap,
  isCollectionAlreadyPresent,
}
