const crypto = require('node:crypto')

function generateDemoPassword() {
  return `GKS-${crypto.randomBytes(12).toString('base64url')}`
}

function hashDemoPassword(username, password) {
  const passwordSalt = crypto.createHash('sha256').update(`shanyu-demo:${username}`).digest('hex').slice(0, 32)
  const passwordHash = crypto.scryptSync(password, passwordSalt, 64).toString('hex')
  return { passwordSalt, passwordHash, passwordAlgorithm: 'scrypt-v1' }
}

function createDemoDataset(now = new Date().toISOString(), password = generateDemoPassword()) {
  const accounts = [
    ['demo-student-yuxi', 'demo_yuxi', '小雨', 'student'],
    ['demo-student-xiaoman', 'demo_xiaoman', '小满', 'student'],
    ['demo-student-xiaochuan', 'demo_xiaochuan', '小川', 'student'],
    ['demo-teacher', 'demo_teacher', '李老师（演示）', 'teacher'],
    ['demo-admin', 'demo_admin', '项目管理员（演示）', 'project_admin'],
  ].map(([id, username, displayName, role]) => ({ id, data: { username, usernameNormalized: username, displayName, role, status: 'active', isDemo: true, ...hashDemoPassword(username, password), createdAt: now, updatedAt: now } }))
  const profiles = [
    ['demo-profile-yuxi', 'demo-student-yuxi', '小雨', '六年级'],
    ['demo-profile-xiaoman', 'demo-student-xiaoman', '小满', '四年级'],
    ['demo-profile-xiaochuan', 'demo-student-xiaochuan', '小川', '五年级'],
  ].map(([id, userId, nickname, grade]) => ({ id, data: { userId, nickname, grade, school: '黔星小学（演示）', className: '演示班', ageTheme: grade === '四年级' ? 'middle' : 'senior', isDemo: true, createdAt: now, updatedAt: now } }))
  const memories = [
    ['demo-memory-1', 'demo-student-yuxi', 'interest', '喜欢篮球、数学和观察植物', 5],
    ['demo-memory-2', 'demo-student-yuxi', 'event', '数学测验考到 95 分，老师表扬了作业', 4],
    ['demo-memory-3', 'demo-student-yuxi', 'event', '最近投篮比以前更准了', 4],
    ['demo-memory-4', 'demo-student-yuxi', 'goal', '想把英语听写练好', 4],
    ['demo-memory-5', 'demo-student-yuxi', 'concern', '最近和同伴相处时有一点普通的小困扰', 3],
    ['demo-memory-6', 'demo-student-xiaoman', 'interest', '喜欢观察植物、画画和科学实验', 4],
    ['demo-memory-7', 'demo-student-xiaochuan', 'interest', '喜欢足球和英语', 4],
  ].map(([id, userId, type, content, importance]) => ({ id, data: { userId, type, content, importance, status: 'active', isDemo: true, createdAt: now, updatedAt: now } }))
  const needs = [
    ['demo-need-1', 'demo-student-yuxi', 'material', 'books', '想看适合六年级的课外读物', 'pending'],
    ['demo-need-2', 'demo-student-yuxi', 'teaching', 'sports', '希望有更多篮球和体育活动', 'in_progress'],
    ['demo-need-3', 'demo-student-xiaoman', 'teaching', 'science', '想参加能自己动手的科学实验课', 'pending'],
    ['demo-need-4', 'demo-student-xiaoman', 'material', 'school_supplies', '希望有画画用品', 'resolved'],
    ['demo-need-5', 'demo-student-xiaochuan', 'teaching', 'english', '想多练习英语口语', 'pending'],
  ].map(([id, studentId, kind, category, detail, status]) => ({ id, data: { studentId, kind, category, detail, priority: 2, status, isDemo: true, createdAt: now, updatedAt: now } }))
  const alerts = [
    ['demo-alert-1', 'demo-student-xiaochuan', '小川', 'orange', 'student_request', 'bullying', '近期与同学相处出现持续困扰，希望找老师沟通。', 'in_progress'],
    ['demo-alert-2', 'demo-student-yuxi', '小雨', 'yellow', 'ai_signal', 'emotional_distress', '学生近期有一点想念家人，建议日常关心。', 'watching'],
    ['demo-alert-3', 'demo-student-xiaoman', '小满', 'yellow', 'ai_signal', 'talk_request', '学生曾希望获得学习上的鼓励，已完成一次关心。', 'resolved'],
  ].map(([id, studentId, studentNickname, level, source, riskType, summary, status]) => ({ id, data: { studentId, studentNickname, studentGrade: studentNickname === '小雨' ? '六年级' : studentNickname === '小满' ? '四年级' : '五年级', level, source, riskType, summary, status, isDemo: true, createdAt: now, updatedAt: now } }))
  return { accounts, profiles, memories, needs, alerts, now }
}

async function seedDemoData(db, now = new Date().toISOString()) {
  const demoPassword = generateDemoPassword()
  const data = createDemoDataset(now, demoPassword)
  const put = (collection, item) => db.collection(collection).doc(item.id).set({ data: item.data })
  const assignments = ['yuxi', 'xiaoman', 'xiaochuan'].map((name) => ({ id: `demo-assignment-${name}`, data: { teacherId: 'demo-teacher', studentId: `demo-student-${name}`, active: true, isDemo: true, createdAt: now, updatedAt: now } }))
  const conversation = { id: 'demo-conversation-yuxi', data: { userId: 'demo-student-yuxi', title: '篮球和今天的小进步', status: 'active', messageCount: 4, isDemo: true, createdAt: now, updatedAt: now, lastMessageAt: now, lastMessagePreview: '我记住这颗小小的成长星了。' } }
  const messages = [
    ['demo-message-1', 1, 'user', '今天体育课我第一次投进了球。'],
    ['demo-message-2', 2, 'assistant', '太棒了！第一次投进时，你心里是不是像亮起了一颗星？'],
    ['demo-message-3', 3, 'user', '是的，我还想把投篮练得更准。'],
    ['demo-message-4', 4, 'assistant', '那就把这颗星记下来。下次练习时，可以先给自己定一个小目标。'],
  ].map(([id, seq, role, content]) => ({ id, data: { userId: 'demo-student-yuxi', conversationId: conversation.id, seq, role, content, type: 'text', safetyLevel: 'normal', isDemo: true, createdAt: now } }))
  const actions = [
    { id: 'demo-care-1', data: { alertId: 'demo-alert-1', studentId: 'demo-student-xiaochuan', teacherId: 'demo-teacher', type: 'status_changed', fromStatus: 'pending', toStatus: 'in_progress', isDemo: true, createdAt: now } },
    { id: 'demo-care-2', data: { alertId: 'demo-alert-1', studentId: 'demo-student-xiaochuan', teacherId: 'demo-teacher', type: 'talked', note: '已与学生单独沟通，约定继续关注同伴相处情况。', isDemo: true, createdAt: now } },
  ]
  const letter = { id: 'demo-family-letter-yuxi', data: { studentId: 'demo-student-yuxi', content: '这周我在体育课第一次投进了球，数学测验也考到了 95 分。我还想继续把英语听写练好。\n\n这些是我最近想告诉你们的小事。', status: 'draft', isDemo: true, createdAt: now, updatedAt: now } }
  const writes = [
    ...data.accounts.map((item) => put('accounts', item)), ...data.profiles.map((item) => put('users', item)), ...assignments.map((item) => put('teacherStudents', item)),
    put('conversations', conversation), ...messages.map((item) => put('messages', item)), ...data.memories.map((item) => put('memories', item)),
    ...data.needs.map((item) => put('studentNeeds', item)), ...data.alerts.map((item) => put('alerts', item)), ...actions.map((item) => put('careActions', item)), put('familyLetters', letter),
  ]
  await Promise.all(writes)
  return { seeded: true, accountCount: data.accounts.length, recordCount: writes.length, usernames: data.accounts.map((item) => item.data.username), demoPassword }
}

async function clearDemoData(db) {
  const collections = ['accounts', 'users', 'teacherStudents', 'conversations', 'messages', 'memories', 'studentNeeds', 'alerts', 'careActions', 'familyLetters']
  const results = await Promise.all(collections.map(async (name) => db.collection(name).where({ isDemo: true }).remove()))
  return { cleared: true, removed: results.reduce((sum, result) => sum + (result.stats?.removed || 0), 0) }
}

module.exports = { clearDemoData, createDemoDataset, generateDemoPassword, hashDemoPassword, seedDemoData }
