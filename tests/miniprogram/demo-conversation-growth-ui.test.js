const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '../..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')

test('demo letter paper scrolls with its text and help choices stay inside the frame', () => {
  const wxml = read('miniprogram/pages/demo/demo.wxml')
  const wxss = read('miniprogram/pages/demo/demo.wxss')

  assert.match(wxml, /class="mock detailed-letter"><view class="letter-paper">/)
  assert.match(wxss, /\.letter-paper\{[^}]*background-image:/s)
  assert.match(wxss, /\.help-options\{[^}]*grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/s)
  assert.match(wxss, /\.help-options button\{[^}]*min-width:0/s)
})

test('demo care workbench has actionable orange and red cases', () => {
  const wxml = read('miniprogram/pages/demo/demo.wxml')
  const source = read('miniprogram/pages/demo/demo.js')

  assert.match(wxml, /红色紧急/)
  assert.match(source, /橙色重点/)
  assert.match(wxml, /bindtap="startDemoCare"/)
  assert.match(wxml, /bindtap="openDemoCare"/)
  assert.match(wxml, /class="care-timeline"/)
})

test('all four demo help choices are centered and drive the care-side preview', () => {
  const wxml = read('miniprogram/pages/demo/demo.wxml')
  const wxss = read('miniprogram/pages/demo/demo.wxss')
  const source = read('miniprogram/pages/demo/demo.js')

  assert.equal((wxml.match(/bindtap="selectDemoHelp"/g) || []).length, 4)
  assert.match(wxml, /data-category="bullying"/)
  assert.match(wxml, /data-category="family"/)
  assert.match(wxml, /data-category="talk_teacher"/)
  assert.match(wxml, /data-category="distress"/)
  assert.match(wxml, /selectedHelp\.summary/)
  assert.match(wxss, /\.help-demo\{[^}]*text-align:center/s)
  assert.match(wxss, /\.help-options button\{[^}]*text-align:center/s)
  assert.match(source, /selectDemoHelp\(event\)/)
})

test('chat exposes a new-conversation action while keeping history and account memories', () => {
  const wxml = read('miniprogram/pages/chat/chat.wxml')
  const source = read('miniprogram/pages/chat/chat.js')

  assert.match(wxml, /bindtap="startNewConversation"/)
  assert.match(source, /聊天会保留/)
  assert.match(source, /成长信息会在不同对话间继续共用/)
  assert.match(source, /conversationId:\s*''/)
})

test('growth separates the star map from action tools and profile does not duplicate wishes', () => {
  const growth = read('miniprogram/pages/growth/growth.wxml')
  const profile = read('miniprogram/pages/profile/profile.wxml')

  assert.match(growth, /01 · 成长星图/)
  assert.match(growth, /02 · 成长连接/)
  assert.match(growth, /class="growth-map-zone"/)
  assert.match(growth, /class="connection-zone"/)
  assert.doesNotMatch(profile, /我的小小心愿/)
})
