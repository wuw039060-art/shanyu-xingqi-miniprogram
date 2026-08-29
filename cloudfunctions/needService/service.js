const { AppError } = require('./lib/errors')

const CATEGORIES = Object.freeze({
  material: ['books', 'school_supplies', 'clothing', 'digital', 'sports', 'other'],
  teaching: ['chinese', 'math', 'english', 'science', 'arts', 'sports', 'safety', 'mental_health', 'other'],
})

function requireStudent(session) {
  if (!session) throw new AppError('UNAUTHENTICATED', '请先登录。')
  if (session.role !== 'student') throw new AppError('STUDENT_ONLY', '只有学生账号可以填写需求。')
  return session
}

function validateNeed(input = {}) {
  const kind = String(input.kind || '').trim()
  const category = String(input.category || '').trim()
  const detail = String(input.detail || '').trim()
  const priority = Number(input.priority || 2)
  if (!CATEGORIES[kind] || !CATEGORIES[kind].includes(category)) {
    throw new AppError('VALIDATION_ERROR', '请选择有效的需求类别。')
  }
  if (detail.length < 2 || detail.length > 120) {
    throw new AppError('VALIDATION_ERROR', '需求说明请填写 2‑120 个字。')
  }
  if (![1, 2, 3].includes(priority)) {
    throw new AppError('VALIDATION_ERROR', '请选择有效的需求程度。')
  }
  return { kind, category, detail, priority }
}

function createNeedService({ repository, clock = () => new Date().toISOString() }) {
  return {
    async submit(session, input) {
      const student = requireStudent(session)
      const need = validateNeed(input)
      return repository.create({
        ...need,
        studentId: student.accountId,
        status: 'pending',
        createdAt: clock(),
        updatedAt: clock(),
      })
    },

    async listMine(session) {
      const student = requireStudent(session)
      return repository.listByStudent(student.accountId)
    },
  }
}

module.exports = { CATEGORIES, createNeedService, requireStudent, validateNeed }
