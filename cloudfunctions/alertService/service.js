const { AppError } = require('./lib/errors')

function createAlertService({
  repository,
  clock = () => new Date().toISOString(),
}) {
  function requireTeacher(session) {
    if (!session) throw new AppError('UNAUTHENTICATED', '请先登录。')
    if (session.role !== 'teacher') throw new AppError('TEACHER_ONLY', '只有教师可以接收学生预警。')
    return session
  }

  function requireStudent(session) {
    if (!session) throw new AppError('UNAUTHENTICATED', '请先登录。')
    if (session.role !== 'student') throw new AppError('STUDENT_ONLY', '只有学生可以发起这项求助。')
    return session
  }

  const helpCategories = {
    bullying: { level: 'orange', riskType: 'bullying', summary: '学生主动表示遇到同伴欺负，希望老师尽快关心和了解情况。' },
    family: { level: 'orange', riskType: 'family_distress', summary: '学生主动表示家庭环境让自己感到困扰，希望老师尽快关心。' },
    medical: { level: 'yellow', riskType: 'physical_discomfort', summary: '学生主动表示身体不舒服，希望获得成人帮助。' },
    distress: { level: 'orange', riskType: 'emotional_distress', summary: '学生主动表示目前心里特别难受，希望老师尽快关心。' },
    talk_teacher: { level: 'yellow', riskType: 'talk_request', summary: '学生主动希望找老师聊一聊，请在合适时间给予回应。' },
    other: { level: 'yellow', riskType: 'help_request', summary: '学生主动发出了求助请求，希望老师给予关心。' },
  }

  return {
    async getStatus(session) {
      const teacher = requireTeacher(session)
      const recipient = await repository.findRecipient(teacher.accountId)
      const enabled = Boolean(recipient && (recipient.preferenceEnabled ?? recipient.active))
      const deliveryReady = Boolean(recipient && (recipient.deliveryReady ?? recipient.active))
      return { active: enabled, enabled, deliveryReady }
    },

    async registerRecipient(session) {
      const teacher = requireTeacher(session)
      const now = clock()
      return repository.upsertRecipient(teacher.accountId, {
        openid: teacher.openid,
        role: 'teacher',
        preferenceEnabled: true,
        deliveryReady: true,
        active: true,
        subscribedAt: now,
        updatedAt: now,
      })
    },

    async listAlerts(session) {
      const teacher = requireTeacher(session)
      const recipient = await repository.findRecipient(teacher.accountId)
      const enabled = Boolean(recipient && (recipient.preferenceEnabled ?? recipient.active))
      if (!enabled) {
        throw new AppError('ALERT_ACCESS_DENIED', '你没有查看预警记录的权限。')
      }
      return repository.listAlertsForTeacher(teacher.accountId)
    },

    async createHelpRequest(session, input = {}) {
      const student = requireStudent(session)
      const category = String(input.category || '').trim()
      const config = helpCategories[category]
      if (!config) throw new AppError('VALIDATION_ERROR', '请选择最接近的一项。')
      const profile = await repository.findStudentProfile(student.accountId)
      const now = clock()
      return repository.createAlert({
        studentId: student.accountId,
        studentNickname: profile?.nickname || '学生',
        studentGrade: profile?.grade || '',
        level: config.level,
        riskType: config.riskType,
        summary: config.summary,
        source: 'student_request',
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      })
    },
  }
}

module.exports = { createAlertService }
