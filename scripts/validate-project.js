const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')

function readJson(relativePath) {
  const absolutePath = path.join(root, relativePath)
  return JSON.parse(fs.readFileSync(absolutePath, 'utf8'))
}

function assertFile(relativePath) {
  if (!fs.existsSync(path.join(root, relativePath))) {
    throw new Error(`缺少文件：${relativePath}`)
  }
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory() && entry.name === 'node_modules') return []
    const absolutePath = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(absolutePath) : [absolutePath]
  })
}

function validate() {
  const project = readJson('project.config.json')
  const app = readJson(`${project.miniprogramRoot}app.json`)

  assertFile(`${project.miniprogramRoot}app.js`)
  assertFile(`${project.miniprogramRoot}app.wxss`)

  for (const page of app.pages) {
    for (const extension of ['js', 'json', 'wxml', 'wxss']) {
      assertFile(`${project.miniprogramRoot}${page}.${extension}`)
    }
  }

  const cloudFunctions = [
    'authService',
    'profileService',
    'chatService',
    'transcribeAudio',
    'memoryService',
    'teacherService',
    'alertService',
    'needService',
    'adminService',
    'familyLetterService',
  ]
  for (const name of cloudFunctions) {
    assertFile(`${project.cloudfunctionRoot}${name}/index.js`)
    assertFile(`${project.cloudfunctionRoot}${name}/package.json`)
  }

  for (const file of walk(path.join(root, project.miniprogramRoot))) {
    if (file.endsWith('.json')) JSON.parse(fs.readFileSync(file, 'utf8'))
    if (file.endsWith('.js')) {
      const source = fs.readFileSync(file, 'utf8')
      new Function(source)
      if (/\b(?:sk|dashscope)-[a-zA-Z0-9_-]{12,}\b/.test(source)) {
        throw new Error(`小程序前端疑似包含 API Key：${path.relative(root, file)}`)
      }
    }
  }

  for (const file of walk(path.join(root, project.cloudfunctionRoot))) {
    if (file.endsWith('.json')) JSON.parse(fs.readFileSync(file, 'utf8'))
    if (file.endsWith('.js')) new Function(fs.readFileSync(file, 'utf8'))
  }

  console.log(`项目结构有效：${app.pages.length} 个页面，${cloudFunctions.length} 个云函数`)
}

try {
  validate()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
