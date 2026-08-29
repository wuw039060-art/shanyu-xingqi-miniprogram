const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '../..')

test('core waiting screens render the shared animated companion', () => {
  const appConfig = JSON.parse(fs.readFileSync(path.join(root, 'miniprogram/app.json'), 'utf8'))
  assert.equal(appConfig.usingComponents['star-loader'], '/components/star-loader/star-loader')

  for (const page of ['login', 'chat', 'teacher-dashboard', 'profile', 'history', 'memories', 'alerts', 'admin-dashboard', 'onboarding']) {
    const wxml = fs.readFileSync(path.join(root, `miniprogram/pages/${page}/${page}.wxml`), 'utf8')
    assert.match(wxml, /<star-loader\b/, `${page} should use the animated loader`)
  }
})

test('chat thinking state has an animated companion and a stable scroll target', () => {
  const wxml = fs.readFileSync(path.join(root, 'miniprogram/pages/chat/chat.wxml'), 'utf8')
  const wxss = fs.readFileSync(path.join(root, 'miniprogram/pages/chat/chat.wxss'), 'utf8')
  assert.match(wxml, /id="typing-indicator"/)
  assert.match(wxml, /class="thinking-dots"/)
  assert.match(wxss, /@keyframes\s+thinking-dot/)
})
