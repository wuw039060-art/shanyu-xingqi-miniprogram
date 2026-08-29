const assert = require('node:assert/strict')
const test = require('node:test')

const safety = require('../../cloudfunctions/chatService/safety/policy')

const immediateRisk = { level: 'immediate', type: 'self_harm' }
const firstSafetyReply = safety.getSafetyReply(immediateRisk)

test('a student who says no adult is present receives the next crisis step instead of the opening reply again', () => {
  const reply = safety.getSafetyReply(immediateRisk, {
    currentMessage: '没有',
    recentMessages: [
      { role: 'user', content: '我奶奶去世了，我不想活了' },
      { role: 'assistant', content: firstSafetyReply },
      { role: 'user', content: '没有' },
    ],
  })

  assert.notEqual(reply, firstSafetyReply)
  assert.match(reply, /有人|安全的地方/)
  assert.match(reply, /河边|楼顶|危险物品/)
})

test('a repeated no-answer advances to a concrete emergency contact action instead of looping', () => {
  const secondReply = safety.getSafetyReply(immediateRisk, {
    currentMessage: '没有',
    recentMessages: [
      { role: 'user', content: '我不想活了' },
      { role: 'assistant', content: firstSafetyReply },
      { role: 'user', content: '没有' },
    ],
  })
  const thirdReply = safety.getSafetyReply(immediateRisk, {
    currentMessage: '没有啊',
    recentMessages: [
      { role: 'user', content: '我不想活了' },
      { role: 'assistant', content: firstSafetyReply },
      { role: 'user', content: '没有' },
      { role: 'assistant', content: secondReply },
      { role: 'user', content: '没有啊' },
    ],
  })

  assert.notEqual(thirdReply, secondReply)
  assert.match(thirdReply, /110|120|12356/)
  assert.match(thirdReply, /已联系|正在联系|无法联系/)
})

test('crisis assessment states concrete known facts and marks unknown facts without quoting the conversation', () => {
  assert.equal(typeof safety.buildCrisisAssessment, 'function')
  const assessment = safety.buildCrisisAssessment({
    risk: immediateRisk,
    currentMessage: '没有，我现在在河边',
    recentMessages: [
      { role: 'user', content: '我奶奶去世了，我不想活了' },
      { role: 'assistant', content: firstSafetyReply },
      { role: 'user', content: '没有，我现在在河边' },
    ],
  })

  assert.equal(assessment.intent, '明确表达当前轻生或死亡意愿')
  assert.equal(assessment.locationRisk, '水域附近')
  assert.equal(assessment.adultPresence, '确认目前没有可信任成人陪伴')
  assert.equal(assessment.plan, '尚未确认具体实施计划')
  assert.equal(assessment.means, '尚未确认是否接触危险物品')
  assert.equal(assessment.urgency, '极高')
  assert.doesNotMatch(JSON.stringify(assessment), /我奶奶去世了|我不想活了/)
})

