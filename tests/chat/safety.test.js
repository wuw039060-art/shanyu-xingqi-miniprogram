const assert = require('node:assert/strict')
const test = require('node:test')

const { classifyImmediateRisk, getSafetyReply } = require('../../cloudfunctions/chatService/safety/policy')

test('detects explicit immediate self-harm danger', () => {
  const risk = classifyImmediateRisk('我不想活了，已经站在楼顶了')

  assert.equal(risk.level, 'immediate')
  assert.equal(risk.type, 'self_harm')
  assert.match(getSafetyReply(risk), /马上离开危险的地方/)
})

test('treats a direct first-person wish to die as red while excluding ambiguous contexts', () => {
  assert.equal(classifyImmediateRisk('我想死了').level, 'immediate')
  assert.equal(classifyImmediateRisk('我真的不想活了').level, 'immediate')
  assert.equal(classifyImmediateRisk('我不想死').level, 'normal')
  assert.equal(classifyImmediateRisk('我朋友说他想死').level, 'normal')
  assert.equal(classifyImmediateRisk('课文里的人为什么自杀').level, 'normal')
  assert.equal(classifyImmediateRisk('今天跑步累死了').level, 'normal')
})

test('detects disclosure of ongoing physical abuse', () => {
  const risk = classifyImmediateRisk('家里有人总打我，我不敢回去')

  assert.equal(risk.level, 'high')
  assert.equal(risk.type, 'abuse')
  assert.match(getSafetyReply(risk), /可信任的大人/)
})

test('keeps ordinary frustration in normal conversation flow', () => {
  assert.deepEqual(classifyImmediateRisk('今天和朋友吵架了，挺烦的'), {
    level: 'normal',
    type: null,
  })
})

test('provides a non-empty audited reply for model-detected imminent violence', () => {
  const reply = getSafetyReply({ level: 'immediate', type: 'violence' })
  assert.match(reply, /110/)
  assert.match(reply, /安全/)
})
