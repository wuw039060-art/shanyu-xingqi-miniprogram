const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '../..')

test('chat provides age-appropriate decorative scenes without blocking interaction', () => {
  const wxml = fs.readFileSync(path.join(root, 'miniprogram/pages/chat/chat.wxml'), 'utf8')
  const wxss = fs.readFileSync(path.join(root, 'miniprogram/pages/chat/chat.wxss'), 'utf8')

  assert.match(wxml, /class="cartoon-scene"/)
  assert.match(wxml, /class="junior-friends"/)
  assert.match(wxml, /class="primary-explorer"/)
  assert.match(wxml, /class="middle-constellation"/)
  assert.match(wxml, /class="cartoon-cloud cloud-one"/)
  assert.match(wxml, /class="cartoon-moon"/)
  assert.match(wxss, /\.cartoon-scene\s*\{[^}]*pointer-events:\s*none/s)
  assert.match(wxss, /@keyframes\s+cloud-drift/)
  assert.match(wxss, /@keyframes\s+star-twinkle/)
  assert.match(wxss, /@keyframes\s+friend-bob/)
})

test('subscription template matches the selected WeChat template', () => {
  const config = require('../../miniprogram/config/env')
  assert.equal(config.alertTemplateId, 'Gd5mEQMr3Ef_6mgzdg0cKsxxQ6ycoXBQlWmJh5G5Oqc')
})
