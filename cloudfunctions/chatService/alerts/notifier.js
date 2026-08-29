function createAlertNotifier({ repository, messenger, clock = () => new Date().toISOString() }) {
  const levelMap = {
    attention: 'yellow',
    high: 'orange',
    immediate: 'red',
  }
  const riskLabels = {
    self_harm: '自伤风险',
    violence: '他伤风险',
    abuse: '暴力或侵害风险',
    bullying: '欺凌风险',
    missing: '失联风险',
    medical: '身体安全风险',
    other: '需要关注的风险',
  }
  const guidance = {
    red: '建议立即人工确认学生当前安全状态。',
    orange: '建议在本周内安排一次私下关心与跟进。',
    yellow: '建议纳入日常观察，留意近期状态变化。',
  }

  function buildSummary(riskType, level) {
    const label = riskLabels[riskType] || riskLabels.other
    return `AI陪伴过程中识别到${label}信号。${guidance[level]}`
  }

  function buildAssessmentSummary(riskType, level, assessment) {
    if (!assessment || riskType !== 'self_harm' || level !== 'red') return buildSummary(riskType, level)
    return [
      `当前风险：${assessment.intent || '出现需要立即核实的自伤风险'}。`,
      `实施情况：${assessment.plan || '尚未确认具体实施计划'}。`,
      `地点风险：${assessment.locationRisk || '尚未确认是否位于危险地点'}。`,
      `危险物品：${assessment.means || '尚未确认是否接触危险物品'}。`,
      `陪伴情况：${assessment.adultPresence || '尚未确认是否有可信任成人陪伴'}。`,
      `求助进展：${assessment.helpStatus || '尚未确认已联系成人或紧急服务'}。`,
      `紧迫程度：${assessment.urgency || '高'}。`,
      '处置建议：立即按学校危机干预流程人工联系学生，优先确认实时安全、危险地点和物品接触情况；在确认安全前不要只依赖线上留言。',
    ].join('\n')
  }

  function isUnknown(value) {
    return !value || /尚未确认|未确认/.test(value)
  }

  function isMaterialEscalation(previous = {}, next = {}) {
    const urgencyRank = { '重点关注': 1, '高': 2, '极高': 3 }
    if ((urgencyRank[next.urgency] || 0) > (urgencyRank[previous.urgency] || 0)) return true
    for (const key of ['plan', 'locationRisk', 'means', 'adultPresence', 'helpStatus']) {
      if (isUnknown(previous[key]) && !isUnknown(next[key])) return true
    }
    return false
  }

  async function deliverIfRed(alert) {
    if (alert.level !== 'red') {
      await repository.recordDeliveries(alert._id, [])
      return { alertId: alert._id, deliveryCount: 0 }
    }

    const recipients = await repository.listActiveRecipients(alert.studentId)
    const deliveries = await Promise.all(recipients.map(async (recipient) => {
      try {
        await messenger.send({
          touser: recipient.openid,
          page: `pages/teacher-dashboard/teacher-dashboard?alertId=${alert._id}`,
          alert,
        })
        return { openid: recipient.openid, status: 'sent' }
      } catch (error) {
        return {
          openid: recipient.openid,
          status: 'failed',
          errorCode: error.errCode || error.code || 'SEND_FAILED',
        }
      }
    }))

    await repository.recordDeliveries(alert._id, deliveries)
    if (recipients.length && repository.consumeRecipients) {
      await repository.consumeRecipients(recipients, clock())
    }
    return { alertId: alert._id, deliveryCount: deliveries.filter((item) => item.status === 'sent').length }
  }

  return {
    async notifyRiskAlert(input) {
      const level = levelMap[input.riskLevel]
      if (!level) return { alertId: null, deliveryCount: 0 }
      const profile = await repository.getStudentProfile(input.studentId)
      const riskAssessment = input.riskAssessment || null
      const alertData = {
        level,
        status: 'open',
        studentId: input.studentId,
        studentNickname: profile?.nickname || '未命名学生',
        studentGrade: profile?.grade || '',
        conversationId: input.conversationId,
        sourceMessageId: input.sourceMessageId,
        riskType: input.riskType,
        riskReason: String(input.riskReason || '').slice(0, 80),
        riskConfidence: Number.isFinite(input.riskConfidence) ? input.riskConfidence : null,
        riskAssessment,
        summary: buildAssessmentSummary(input.riskType, level, riskAssessment),
        createdAt: input.createdAt || clock(),
        updatedAt: input.createdAt || clock(),
      }

      const existing = level === 'red' && repository.findActiveCrisisAlert
        ? await repository.findActiveCrisisAlert(input.studentId, input.conversationId, input.riskType)
        : null
      if (existing && repository.updateAlert) {
        const shouldPushAgain = isMaterialEscalation(existing.riskAssessment, riskAssessment)
        const alert = await repository.updateAlert(existing._id, {
          ...alertData,
          status: existing.status,
          createdAt: existing.createdAt,
          signalCount: (existing.signalCount || 1) + 1,
          lastSignalAt: input.createdAt || clock(),
        })
        if (!shouldPushAgain) return { alertId: alert._id, deliveryCount: 0, updated: true }
        return deliverIfRed(alert)
      }

      const alert = await repository.createAlert({ ...alertData, signalCount: 1 })

      return deliverIfRed(alert)
    },

    async notifyEngagementAlert(input) {
      if (!['orange', 'red'].includes(input.level)) return { alertId: null, deliveryCount: 0 }
      const profile = await repository.getStudentProfile(input.studentId)
      const consecutiveCopy = input.consecutiveDays >= 3
        ? `已连续 ${input.consecutiveDays} 天出现长时间使用。`
        : `当天累计活跃约 ${Math.round(input.activeMinutes || 0)} 分钟。`
      const alert = await repository.createAlert({
        level: input.level,
        status: 'open',
        source: 'usage_signal',
        studentId: input.studentId,
        studentNickname: profile?.nickname || '未命名学生',
        studentGrade: profile?.grade || '',
        conversationId: input.conversationId || '',
        sourceMessageId: input.sourceMessageId || '',
        riskType: 'long_use',
        riskReason: '陪伴功能活跃时长达到关爱阈值',
        riskConfidence: null,
        consecutiveDays: input.consecutiveDays,
        activeMinutes: Math.round(input.activeMinutes || 0),
        summary: `${consecutiveCopy}建议关注近期作息与现实陪伴情况。此信号不代表心理诊断。`,
        createdAt: input.createdAt || clock(),
        updatedAt: input.createdAt || clock(),
      })
      return deliverIfRed(alert)
    },
  }
}

module.exports = { createAlertNotifier }
