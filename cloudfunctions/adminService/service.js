const crypto = require('node:crypto')
const { AppError } = require('./lib/errors')

function requireAdmin(session) {
  if (!session) throw new AppError('UNAUTHENTICATED', '请先登录。')
  if (session.role !== 'project_admin') throw new AppError('ADMIN_ONLY', '只有项目管理员可以查看汇总数据。')
  return session
}

function countBy(items, readKey) {
  const counts = new Map()
  for (const item of items) {
    const key = readKey(item)
    if (key) counts.set(key, (counts.get(key) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((left, right) => right.count - left.count || left.key.localeCompare(right.key))
}

function extractKeywords(items) {
  const stopWords = new Set(['希望', '需要', '想要', '一些', '一个', '可以', '我们', '老师'])
  const words = []
  for (const item of items) {
    const text = String(item.detail || '').replace(/[\s，。、！？,.;:!?/\\]+/g, ' ')
    for (const word of text.split(' ')) {
      const normalized = word.trim().slice(0, 12)
      if (normalized.length >= 2 && !stopWords.has(normalized)) words.push(normalized)
    }
  }
  return countBy(words, (word) => word).slice(0, 12)
}

function aggregateNeeds(items, kind) {
  const selected = items.filter((item) => item.kind === kind)
  return {
    total: selected.length,
    categories: countBy(selected, (item) => item.category),
    keywords: extractKeywords(selected),
  }
}

function defaultCodeGenerator() {
  return `STAR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

function defaultHashCode(code) {
  return crypto.createHash('sha256').update(code).digest('hex')
}

function createAdminService({
  repository,
  codeGenerator = defaultCodeGenerator,
  hashCode = defaultHashCode,
  clock = () => new Date(),
}) {
  return {
    async getDashboard(session) {
      requireAdmin(session)
      const [needs, accountCounts] = await Promise.all([
        repository.listActiveNeeds(),
        repository.countAccountsByRole(),
      ])
      const now = clock()
      const monthPrefix = new Date(now).toISOString().slice(0, 7)
      const statusCounts = { pending: 0, in_progress: 0, resolved: 0 }
      for (const item of needs) {
        const status = item.status === 'resolved' ? 'resolved' : item.status === 'in_progress' ? 'in_progress' : 'pending'
        statusCounts[status] += 1
      }
      return {
        accounts: accountCounts,
        insight: {
          participantCount: new Set(needs.map((item) => item.studentId).filter(Boolean)).size,
          thisMonthCount: needs.filter((item) => String(item.createdAt || '').slice(0, 7) === monthPrefix).length,
          statusCounts,
        },
        needs: {
          material: aggregateNeeds(needs, 'material'),
          teaching: aggregateNeeds(needs, 'teaching'),
        },
      }
    },

    async createTeacherInvite(session) {
      const admin = requireAdmin(session)
      const code = codeGenerator()
      const now = clock()
      const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
      const createdAt = now.toISOString()
      await repository.createTeacherInvite({
        codeHash: hashCode(code),
        status: 'active',
        createdBy: admin.accountId,
        createdAt,
        expiresAt,
      })
      return { code, expiresAt }
    },

    async setNeedGroupStatus(session, input = {}) {
      requireAdmin(session)
      const kind = String(input.kind || '')
      const category = String(input.category || '')
      const status = String(input.status || '')
      if (!['material', 'teaching'].includes(kind) || !category || !['pending', 'in_progress', 'resolved'].includes(status)) {
        throw new AppError('VALIDATION_ERROR', '需求对接状态不正确。')
      }
      return repository.updateNeedGroup(kind, category, { status, updatedAt: new Date(clock()).toISOString() })
    },

    async seedDemoData(session) {
      requireAdmin(session)
      return repository.seedDemoData(new Date(clock()).toISOString())
    },

    async clearDemoData(session) {
      requireAdmin(session)
      return repository.clearDemoData()
    },
  }
}

module.exports = {
  aggregateNeeds,
  createAdminService,
  defaultCodeGenerator,
  defaultHashCode,
  requireAdmin,
}
