const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '../..')

test('chat composer uses a dominant input area with small side actions', () => {
  const wxml = fs.readFileSync(path.join(root, 'miniprogram/components/chat-composer/chat-composer.wxml'), 'utf8')
  const wxss = fs.readFileSync(path.join(root, 'miniprogram/components/chat-composer/chat-composer.wxss'), 'utf8')

  assert.match(wxml, /class="main-input-area"/)
  assert.match(wxml, /focus="\{\{textFocused\}\}"/)
  assert.match(wxml, /catchtouchstart="startVoice"/)
  assert.match(wxml, /catchtouchend="endVoice"/)
  assert.match(wxss, /\.main-input-area\s*\{[^}]*flex:\s*1/s)
  assert.match(wxss, /\.main-input-area\s*\{[^}]*width:\s*0/s)
  assert.match(wxss, /\.mode-button\s*\{[^}]*width:\s*76rpx/s)
  assert.match(wxss, /\.mode-button\s*\{[^}]*flex:\s*0 0 76rpx/s)
  assert.match(wxss, /\.send-button\s*\{[^}]*width:\s*96rpx/s)
  assert.match(wxss, /\.send-button\s*\{[^}]*flex:\s*0 0 96rpx/s)
})

test('profile page omits the requested AI notice sentence', () => {
  const wxml = fs.readFileSync(path.join(root, 'miniprogram/pages/profile/profile.wxml'), 'utf8')
  assert.doesNotMatch(wxml, /小星是 AI 成长陪伴伙伴，回复内容由 AI 生成/)
})

test('long press starts the recorder directly instead of trusting a stale permission flag', () => {
  const source = fs.readFileSync(path.join(root, 'miniprogram/components/chat-composer/chat-composer.js'), 'utf8')
  const startVoice = source.match(/startVoice\(event\)\s*\{([\s\S]*?)\n\s*\},\n\n\s*moveVoice/)

  assert.ok(startVoice)
  assert.match(startVoice[1], /this\.recorder\.start\(/)
  assert.doesNotMatch(startVoice[1], /ensureRecordPermission/)
})
