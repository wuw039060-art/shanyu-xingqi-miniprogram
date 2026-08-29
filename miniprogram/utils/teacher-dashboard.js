const LEVEL_META = {
  red: { text: '红色预警', urgency: '紧急', className: 'red' },
  orange: { text: '橙色预警', urgency: '重点', className: 'orange' },
  yellow: { text: '黄色预警', urgency: '观察', className: 'yellow' },
  normal: { text: '当前正常', urgency: '正常', className: 'normal' },
}
const STATUS_META = {
  open: { text: '待关注', normalized: 'pending' },
  pending: { text: '待关注', normalized: 'pending' },
  acknowledged: { text: '跟进中', normalized: 'in_progress' },
  in_progress: { text: '跟进中', normalized: 'in_progress' },
  watching: { text: '观察中', normalized: 'watching' },
  resolved: { text: '已完成', normalized: 'resolved' },
}

function buildTeacherDashboardView(dashboard = {}, formatTime = (value) => value || '') {
  const summary = dashboard.summary || {}
  const levelCounts = summary.levelCounts || {}
  const statusCounts = summary.statusCounts || {}
  return {
    summary: {
      studentCount: summary.studentCount || 0,
      openAlertCount: summary.openAlertCount || 0,
      totalAlertCount: summary.totalAlertCount || 0,
      levelCounts: {
        red: levelCounts.red || 0,
        orange: levelCounts.orange || 0,
        yellow: levelCounts.yellow || 0,
      },
      statusCounts: {
        pending: statusCounts.pending || 0,
        in_progress: statusCounts.in_progress || 0,
        watching: statusCounts.watching || 0,
        resolved: statusCounts.resolved || 0,
      },
      highPriorityCount: summary.highPriorityCount || 0,
    },
    students: (dashboard.students || []).map((student) => {
      const meta = LEVEL_META[student.highestOpenAlertLevel] || LEVEL_META.normal
      return {
        ...student,
        avatarText: String(student.displayName || student.username || '生').slice(0, 1),
        alertLevelClass: meta.className,
        alertStatusText: student.openAlertCount
          ? `${student.openAlertCount} 条${meta.urgency}待关注`
          : '当前正常',
      }
    }),
    alerts: (dashboard.alerts || []).map((alert) => {
      const meta = LEVEL_META[alert.level] || LEVEL_META.yellow
      const statusMeta = STATUS_META[alert.careStatus || alert.status] || STATUS_META.pending
      return {
        ...alert,
        levelText: meta.text,
        levelClass: meta.className,
        createdAtText: formatTime(alert.createdAt),
        careStatus: statusMeta.normalized,
        statusText: statusMeta.text,
        isPending: statusMeta.normalized === 'pending',
        sourceText: alert.source === 'student_request' ? '孩子主动求助' : alert.source === 'usage_signal' ? '使用时长信号' : 'AI 发现',
      }
    }),
  }
}

function acknowledgeAlertOptimistically(dashboard, alertId) {
  const current = dashboard || { summary: {}, students: [], alerts: [] }
  const target = (current.alerts || []).find((alert) => alert._id === alertId)
  if (!target || !target.isPending) return current

  const alerts = current.alerts.map((alert) => (
    alert._id === alertId ? { ...alert, status: 'in_progress', careStatus: 'in_progress', statusText: '跟进中', isPending: false } : alert
  ))

  return {
    ...current,
    alerts,
  }
}

module.exports = { LEVEL_META, STATUS_META, acknowledgeAlertOptimistically, buildTeacherDashboardView }
