const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const projectRoot = path.resolve(__dirname, '..')

function readJson(relativePath) {
  const absolutePath = path.join(projectRoot, relativePath)
  return JSON.parse(fs.readFileSync(absolutePath, 'utf8'))
}

test('project declares every required page in product flow order', () => {
  const appConfig = readJson('miniprogram/app.json')

  assert.deepEqual(appConfig.pages, [
    'pages/login/login',
    'pages/onboarding/onboarding',
    'pages/chat/chat',
    'pages/growth/growth',
    'pages/history/history',
    'pages/profile/profile',
    'pages/memories/memories',
    'pages/alerts/alerts',
    'pages/teacher-dashboard/teacher-dashboard',
    'pages/needs/needs',
    'pages/admin-dashboard/admin-dashboard',
    'pages/family-letter/family-letter',
    'pages/family-letter-view/family-letter-view',
    'pages/help/help',
    'pages/care-case/care-case',
    'pages/demo/demo',
  ])
})

test('enables WeChat required-component lazy injection', () => {
  const appConfig = readJson('miniprogram/app.json')

  assert.equal(appConfig.lazyCodeLoading, 'requiredComponents')
})

test('does not declare unsupported scope.record metadata in app configuration', () => {
  const appConfig = readJson('miniprogram/app.json')

  assert.equal(appConfig.permission, undefined)
})

test('wechat project points to miniprogram and cloudfunctions roots', () => {
  const projectConfig = readJson('project.config.json')

  assert.equal(projectConfig.miniprogramRoot, 'miniprogram/')
  assert.equal(projectConfig.cloudfunctionRoot, 'cloudfunctions/')
})

test('every declared page has js json wxml and wxss files', () => {
  const appConfig = readJson('miniprogram/app.json')
  const missingFiles = []

  for (const page of appConfig.pages) {
    for (const extension of ['js', 'json', 'wxml', 'wxss']) {
      const relativePath = `miniprogram/${page}.${extension}`
      if (!fs.existsSync(path.join(projectRoot, relativePath))) {
        missingFiles.push(relativePath)
      }
    }
  }

  assert.deepEqual(missingFiles, [])
})
