const { AppError } = require('./lib/errors')

function requireTeacher(session) {
  if (!session) throw new AppError('UNAUTHENTICATED', '请先登录。')
  if (session.role !== 'teacher') throw new AppError('TEACHER_ONLY', '只有教师账号可以使用这个页面。')
  return session
}

function createTeacherService({ repository, clock = () => new Date().toISOString() }) {
  const severity = { red: 3, orange: 2, yellow: 1 }
  const activeStatuses = new Set(['open', 'pending', 'acknowledged', 'in_progress', 'watching'])
  const allowedStatuses = new Set(['pending', 'in_progress', 'watching', 'resolved'])
  const nextStatusMap = { pending: 'in_progress', in_progress: 'watching', watching: 'resolved' }

  function normalizeStatus(status) {
    if (status === 'open') return 'pending'
    if (status === 'acknowledged') return 'in_progress'
    return allowedStatuses.has(status) ? status : 'pending'
  }

  function publicAlert(alert) {
    const assessment = alert.riskAssessment && typeof alert.riskAssessment === 'object'
      ? {
        intent: String(alert.riskAssessment.intent || '').slice(0, 80),
        plan: String(alert.riskAssessment.plan || '').slice(0, 100),
        locationRisk: String(alert.riskAssessment.locationRisk || '').slice(0, 80),
        means: String(alert.riskAssessment.means || '').slice(0, 100),
        adultPresence: String(alert.riskAssessment.adultPresence || '').slice(0, 100),
        helpStatus: String(alert.riskAssessment.helpStatus || '').slice(0, 100),
        urgency: String(alert.riskAssessment.urgency || '').slice(0, 20),
      }
      : null
    return {
      _id: alert._id,
      studentId: alert.studentId,
      studentNickname: alert.studentNickname,
      studentGrade: alert.studentGrade,
      level: alert.level,
      riskType: alert.riskType,
      source: alert.source || 'ai_signal',
      summary: alert.summary,
      riskAssessment: assessment,
      signalCount: Math.max(1, Number(alert.signalCount) || 1),
      lastSignalAt: alert.lastSignalAt,
      status: alert.status,
      careStatus: normalizeStatus(alert.status),
      createdAt: alert.createdAt,
      acknowledgedAt: alert.acknowledgedAt,
      updatedAt: alert.updatedAt,
    }
  }

  function hasCareRecordForStage(actions, stage) {
    return actions.some((action) => {
      if (!action.note || action.type === 'status_changed') return false
      if (action.stage === stage) return true
      // 兼容升级前没有 stage 字段的跟进记录，但不把旧记录当成“观察中”记录。
      return stage === 'in_progress' && !action.stage
    })
  }

  function collapseActiveCrises(alerts) {
    const collapsed = []
    const activeByCrisis = new Map()
    for (const source of alerts) {
      const alert = { ...source }
      const canCollapse = alert.level === 'red' && activeStatuses.has(alert.status)
        && alert.studentId && alert.conversationId && alert.riskType
      if (!canCollapse) {
        collapsed.push(alert)
        continue
      }
      const key = `${alert.studentId}:${alert.conversationId}:${alert.riskType}`
      const existing = activeByCrisis.get(key)
      if (existing) {
        existing.signalCount = (Number(existing.signalCount) || 1) + (Number(alert.signalCount) || 1)
        continue
      }
      activeByCrisis.set(key, alert)
      collapsed.push(alert)
    }
    return collapsed
  }

  return {
    async getDashboard(session) {
      const teacher = requireTeacher(session)
      const students = await repository.listAssignedStudents(teacher.accountId)
      const studentIds = students.map((student) => student.studentId)
      const rawAlerts = studentIds.length ? await repository.listAlertsForStudents(studentIds) : []
      const alerts = collapseActiveCrises(rawAlerts)
      const openCounts = new Map()
      const highestOpenLevels = new Map()
      const levelCounts = { red: 0, orange: 0, yellow: 0 }
      const statusCounts = { pending: 0, in_progress: 0, watching: 0, resolved: 0 }
      for (const alert of alerts) {
        if (levelCounts[alert.level] !== undefined) levelCounts[alert.level] += 1
        const normalizedStatus = normalizeStatus(alert.status)
        if (statusCounts[normalizedStatus] !== undefined) statusCounts[normalizedStatus] += 1
        if (activeStatuses.has(alert.status)) {
          openCounts.set(alert.studentId, (openCounts.get(alert.studentId) || 0) + 1)
          const previous = highestOpenLevels.get(alert.studentId)
          if (!previous || (severity[alert.level] || 0) > (severity[previous] || 0)) {
            highestOpenLevels.set(alert.studentId, alert.level)
          }
        }
      }
      const safeAlerts = alerts
        .map(publicAlert)
        .sort((left, right) => (severity[right.level] || 0) - (severity[left.level] || 0))
      return {
        summary: {
          studentCount: students.length,
          openAlertCount: alerts.filter((alert) => activeStatuses.has(alert.status)).length,
          totalAlertCount: alerts.length,
          levelCounts,
          statusCounts,
          highPriorityCount: alerts.filter((alert) => alert.level === 'red' && activeStatuses.has(alert.status)).length,
        },
        students: students.map((student) => ({
          ...student,
          openAlertCount: openCounts.get(student.studentId) || 0,
          highestOpenAlertLevel: highestOpenLevels.get(student.studentId) || 'normal',
        })),
        alerts: safeAlerts,
      }
    },

    async addStudent(session, usernameInput) {
      const teacher = requireTeacher(session)
      const username = String(usernameInput || '').trim().toLowerCase()
      if (!username) throw new AppError('VALIDATION_ERROR', '请输入学生账号。')
      const student = await repository.findStudentByUsername(username)
      if (!student || student.role !== 'student') {
        throw new AppError('STUDENT_NOT_FOUND', '没有找到这个学生账号。')
      }
      return repository.upsertAssignment(teacher.accountId, student._id, {
        active: true,
        createdAt: clock(),
        updatedAt: clock(),
      })
    },

    async removeStudent(session, studentId) {
      const teacher = requireTeacher(session)
      if (!studentId || !await repository.isAssigned(teacher.accountId, studentId)) {
        throw new AppError('STUDENT_NOT_FOUND', '这个学生不在你的名单中。')
      }
      return repository.deactivateAssignment(teacher.accountId, studentId, {
        active: false,
        removedAt: clock(),
        updatedAt: clock(),
      })
    },

    async acknowledgeAlert(session, alertId) {
      const teacher = requireTeacher(session)
      const alert = await repository.findAlert(alertId)
      if (!alert) throw new AppError('ALERT_NOT_FOUND', '这条预警不存在。')
      if (!await repository.isAssigned(teacher.accountId, alert.studentId)) {
        throw new AppError('ALERT_ACCESS_DENIED', '你无权处理这条预警。')
      }
      return repository.acknowledgeAlert(alertId, {
        status: 'in_progress',
        acknowledgedBy: teacher.accountId,
        acknowledgedAt: clock(),
        updatedAt: clock(),
      })
    },

    async startCare(session, alertId) {
      const teacher = requireTeacher(session)
      const alert = await repository.findAlert(alertId)
      if (!alert) throw new AppError('ALERT_NOT_FOUND', '这条关爱事项不存在。')
      if (!await repository.isAssigned(teacher.accountId, alert.studentId)) throw new AppError('ALERT_ACCESS_DENIED', '你无权处理这条关爱事项。')
      const currentStatus = normalizeStatus(alert.status)
      if (currentStatus === 'in_progress') return alert
      if (currentStatus !== 'pending') throw new AppError('INVALID_CARE_TRANSITION', '当前状态不能重新开始跟进。')
      const now = clock()
      const updated = await repository.updateAlert(alertId, { status: 'in_progress', acknowledgedBy: teacher.accountId, acknowledgedAt: now, updatedAt: now })
      await repository.createCareAction({ alertId, studentId: alert.studentId, teacherId: teacher.accountId, type: 'status_changed', fromStatus: currentStatus, toStatus: 'in_progress', createdAt: now })
      return updated
    },

    async addCareAction(session, alertId, input = {}) {
      const teacher = requireTeacher(session)
      const alert = await repository.findAlert(alertId)
      if (!alert) throw new AppError('ALERT_NOT_FOUND', '这条关爱事项不存在。')
      if (!await repository.isAssigned(teacher.accountId, alert.studentId)) throw new AppError('ALERT_ACCESS_DENIED', '你无权处理这条关爱事项。')
      const note = String(input.note || '').trim().slice(0, 300)
      if (!note) throw new AppError('VALIDATION_ERROR', '请简单记录已经做过的关心。')
      const type = ['talked', 'called_guardian', 'referred', 'other'].includes(input.type) ? input.type : 'other'
      const stage = normalizeStatus(alert.status)
      if (stage === 'pending') throw new AppError('CARE_NOT_STARTED', '请先开始跟进，再添加关爱记录。')
      if (stage === 'resolved') throw new AppError('CARE_ALREADY_RESOLVED', '这项关爱已经完成，不能继续添加阶段记录。')
      return repository.createCareAction({ alertId, studentId: alert.studentId, teacherId: teacher.accountId, type, note, stage, createdAt: clock() })
    },

    async setCareStatus(session, alertId, status) {
      const teacher = requireTeacher(session)
      if (!allowedStatuses.has(status)) throw new AppError('VALIDATION_ERROR', '关爱状态不正确。')
      const alert = await repository.findAlert(alertId)
      if (!alert) throw new AppError('ALERT_NOT_FOUND', '这条关爱事项不存在。')
      if (!await repository.isAssigned(teacher.accountId, alert.studentId)) throw new AppError('ALERT_ACCESS_DENIED', '你无权处理这条关爱事项。')
      const currentStatus = normalizeStatus(alert.status)
      if (status === currentStatus) return alert
      if (nextStatusMap[currentStatus] !== status) {
        throw new AppError('INVALID_CARE_TRANSITION', '关爱流程需要按“跟进中 → 观察中 → 已完成”的顺序推进。')
      }
      if (currentStatus !== 'pending') {
        const actions = await repository.listCareActions(alertId)
        if (!hasCareRecordForStage(actions, currentStatus)) {
          const stageLabel = currentStatus === 'in_progress' ? '跟进中' : '观察中'
          throw new AppError('CARE_RECORD_REQUIRED', `请先添加一条“${stageLabel}”关爱记录，再进入下一阶段。`)
        }
      }
      const now = clock()
      const updated = await repository.updateAlert(alertId, {
        status,
        updatedAt: now,
        ...(status === 'in_progress' ? { acknowledgedBy: teacher.accountId, acknowledgedAt: now } : {}),
        ...(status === 'resolved' ? { resolvedAt: now, resolvedBy: teacher.accountId } : {}),
      })
      await repository.createCareAction({ alertId, studentId: alert.studentId, teacherId: teacher.accountId, type: 'status_changed', fromStatus: currentStatus, toStatus: status, createdAt: now })
      return updated
    },

    async getCareCase(session, alertId) {
      const teacher = requireTeacher(session)
      const alert = await repository.findAlert(alertId)
      if (!alert) throw new AppError('ALERT_NOT_FOUND', '这条关爱事项不存在。')
      if (!await repository.isAssigned(teacher.accountId, alert.studentId)) throw new AppError('ALERT_ACCESS_DENIED', '你无权查看这条关爱事项。')
      const actions = await repository.listCareActions(alertId)
      const currentStatus = normalizeStatus(alert.status)
      const nextStatus = nextStatusMap[currentStatus] || null
      const canAdvance = Boolean(nextStatus && (currentStatus === 'pending' || hasCareRecordForStage(actions, currentStatus)))
      return {
        alert: publicAlert(alert),
        actions,
        workflow: {
          currentStatus,
          nextStatus,
          canAdvance,
          requirement: nextStatus && !canAdvance
            ? `请先添加一条“${currentStatus === 'in_progress' ? '跟进中' : '观察中'}”关爱记录。`
            : '',
        },
      }
    },
  }
}

module.exports = { createTeacherService, requireTeacher }
