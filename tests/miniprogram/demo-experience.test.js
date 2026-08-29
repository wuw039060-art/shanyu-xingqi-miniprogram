const assert = require('node:assert/strict')
const test = require('node:test')
const { createDemoReply } = require('../../miniprogram/utils/demo-experience')
test('demo replies change with the visitor input instead of returning one fixed sentence', () => {
  assert.notEqual(createDemoReply('我今天投篮进了三个'), createDemoReply('我有点想奶奶'))
  assert.match(createDemoReply('我今天看到了彩虹'), /彩虹/)
})
test('demo still gives an audited urgent-safety response', () => { assert.match(createDemoReply('我想死了'), /110.*120.*12356/) })
