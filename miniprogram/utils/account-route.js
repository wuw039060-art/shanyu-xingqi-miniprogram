function getAccountRoute(account, hasProfile = false) {
  if (account && account.role === 'teacher') {
    return { method: 'reLaunch', url: '/pages/teacher-dashboard/teacher-dashboard' }
  }
  if (account && account.role === 'project_admin') {
    return { method: 'reLaunch', url: '/pages/admin-dashboard/admin-dashboard' }
  }
  if (account && account.role === 'student' && hasProfile) {
    return { method: 'switchTab', url: '/pages/chat/chat' }
  }
  return { method: 'redirectTo', url: '/pages/onboarding/onboarding' }
}

module.exports = { getAccountRoute }
