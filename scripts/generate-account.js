const crypto = require('node:crypto')

const [, , usernameInput, displayNameInput, roleInput = 'teacher'] = process.argv
const username = String(usernameInput || '').trim()
const usernameNormalized = username.toLowerCase()
const displayName = String(displayNameInput || '').trim()
const role = String(roleInput || '').trim()

if (!/^[a-zA-Z0-9_.-]{4,32}$/.test(username) || !displayName || !['teacher', 'student', 'project_admin'].includes(role)) {
  console.error('用法：npm run account:create -- admin01 "项目管理员" project_admin')
  console.error('账号需为 4‑32 位字母、数字或 _.-，角色只能是 teacher、student 或 project_admin。')
  process.exit(1)
}

function readHiddenPassword(prompt) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
      reject(new Error('请在本地交互式终端中运行，以避免密码出现在命令历史中。'))
      return
    }
    let password = ''
    process.stdout.write(prompt)
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.setEncoding('utf8')
    const onData = (character) => {
      if (character === '\u0003') {
        process.stdout.write('\n')
        process.exit(130)
      }
      if (character === '\r' || character === '\n') {
        process.stdin.setRawMode(false)
        process.stdin.pause()
        process.stdin.removeListener('data', onData)
        process.stdout.write('\n')
        resolve(password)
        return
      }
      if (character === '\u007f') {
        password = password.slice(0, -1)
        return
      }
      password += character
    }
    process.stdin.on('data', onData)
  })
}

async function main() {
  const password = await readHiddenPassword('请输入账号密码（不会显示）：')
  if (password.length < 8 || password.length > 64) {
    throw new Error('密码需要 8‑64 个字符。')
  }
  const passwordSalt = crypto.randomBytes(16).toString('hex')
  const passwordHash = crypto.scryptSync(password, passwordSalt, 64).toString('hex')
  const now = new Date().toISOString()
  console.log(JSON.stringify({
    username,
    usernameNormalized,
    displayName,
    role,
    status: 'active',
    passwordSalt,
    passwordHash,
    passwordAlgorithm: 'scrypt-v1',
    createdAt: now,
    updatedAt: now,
  }, null, 2))
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
