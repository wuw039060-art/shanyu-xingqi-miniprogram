const assert = require('node:assert/strict')
const test = require('node:test')

const {
  acknowledgeAlertOptimistically,
  buildTeacherDashboardView,
} = require('../../miniprogram/utils/teacher-dashboard')

test('builds privacy-safe three-level dashboard labels', () => {
  const result = buildTeacherDashboardView({
    summary: { studentCount: 2, openAlertCount: 2, totalAlertCount: 3, levelCounts: { red: 1, orange: 1, yellow: 1 } },
    students: [
      { studentId: 's1', displayName: '小雨', openAlertCount: 1, highestOpenAlertLevel: 'red' },
      { studentId: 's2', username: 'xiaoming', openAlertCount: 0, highestOpenAlertLevel: 'normal' },
    ],
    alerts: [
      { _id: 'a1', level: 'red', status: 'open', summary: 'AI识别到自伤风险信号。' },
      { _id: 'a2', level: 'orange', status: 'acknowledged', summary: 'AI识别到欺凌风险信号。' },
    ],
  }, () => '2026-08-29 09:00')

  assert.equal(result.students[0].alertStatusText, '1 条紧急待关注')
  assert.equal(result.students[1].alertStatusText, '当前正常')
  assert.deepEqual(result.alerts.map((item) => item.levelText), ['红色预警', '橙色预警'])
  assert.equal(result.alerts[0].createdAtText, '2026-08-29 09:00')
  assert.equal(result.alerts[0].contentExcerpt, undefined)
})

test('acknowledging an alert updates the visible dashboard immediately without a reload', () => {
  assert.equal(typeof acknowledgeAlertOptimistically, 'function')
  const dashboard = buildTeacherDashboardView({
    summary: { studentCount: 1, openAlertCount: 2, totalAlertCount: 2, levelCounts: { red: 1, orange: 1, yellow: 0 } },
    students: [
      { studentId: 's1', displayName: '001', openAlertCount: 2, highestOpenAlertLevel: 'red' },
    ],
    alerts: [
      { _id: 'red-1', studentId: 's1', level: 'red', status: 'open' },
      { _id: 'orange-1', studentId: 's1', level: 'orange', status: 'open' },
    ],
  })

  const next = acknowledgeAlertOptimistically(dashboard, 'red-1')

  assert.equal(next.alerts[0].status, 'in_progress')
  assert.equal(next.alerts[0].statusText, '跟进中')
  assert.equal(next.summary.openAlertCount, 2)
  assert.equal(next.summary.levelCounts.red, 1)
  assert.equal(next.students[0].openAlertCount, 2)
  assert.equal(next.students[0].highestOpenAlertLevel, 'red')
})
