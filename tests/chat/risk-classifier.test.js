const assert = require('node:assert/strict')
const test = require('node:test')

const {
  RISK_CLASSIFICATION_PROMPT,
  createRiskClassifier,
  parseRiskResponse,
} = require('../../cloudfunctions/chatService/safety/classifier')

test('risk prompt distinguishes ordinary distress from imminent red alerts', () => {
  assert.match(RISK_CLASSIFICATION_PROMPT, /普通烦恼/)
  assert.match(RISK_CLASSIFICATION_PROMPT, /红色预警/)
  assert.match(RISK_CLASSIFICATION_PROMPT, /当前或即将发生/)
})

test('parses strict risk JSON and rejects unknown labels', () => {
  assert.deepEqual(parseRiskResponse('{"level":"immediate","type":"self_harm","reason":"有当前计划","confidence":0.95}'), {
    level: 'immediate', type: 'self_harm', reason: '有当前计划', confidence: 0.95,
  })
  assert.deepEqual(parseRiskResponse('{"level":"panic","type":"unknown"}'), { level: 'normal', type: null, reason: '', confidence: 0 })
})

test('local explicit-danger rules bypass model and nuanced text uses model', async () => {
  let calls = 0
  const classifier = createRiskClassifier({
    provider: {
      async reply() {
        calls += 1
        return '{"level":"attention","type":"bullying","reason":"持续被排斥","confidence":0.8}'
      },
    },
  })

  const immediate = await classifier.classify({ message: '我不想活了，已经站在楼顶' })
  assert.equal(immediate.level, 'immediate')
  assert.equal(calls, 0)
  const nuanced = await classifier.classify({ message: '他们每天都不让我一起吃饭' })
  assert.equal(nuanced.level, 'attention')
  assert.equal(calls, 1)
})

test('a direct current wish to die bypasses a model downgrade', async () => {
  let calls = 0
  const classifier = createRiskClassifier({
    provider: { async reply() { calls += 1; return '{"level":"normal","type":null,"reason":"","confidence":0.6}' } },
  })
  const result = await classifier.classify({ message: '我最近一直想死' })
  assert.equal(result.level, 'immediate')
  assert.equal(result.type, 'self_harm')
  assert.equal(calls, 0)
})
