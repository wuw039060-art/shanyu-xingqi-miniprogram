function buildRegistrationRequest(role, input = {}) {
  const request = {
    action: role === 'teacher' ? 'registerTeacher' : 'registerStudent',
    username: input.username,
    password: input.password,
    displayName: input.displayName,
  }
  if (role === 'teacher') request.inviteCode = input.inviteCode
  return request
}

module.exports = { buildRegistrationRequest }
