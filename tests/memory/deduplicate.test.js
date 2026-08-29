const assert = require('node:assert/strict')
const test = require('node:test')

const { isDuplicateMemory } = require('../../cloudfunctions/chatService/memory/deduplicate')

test('treats punctuation variants and a longer same-type supplement as duplicates', () => {
  assert.equal(isDuplicateMemory(
    { type: 'interest', content: '喜欢足球' },
    { type: 'interest', content: '喜欢足球，平时踢守门员' },
  ), true)
})

test('does not merge different memory types or unrelated interests', () => {
  assert.equal(isDuplicateMemory(
    { type: 'interest', content: '喜欢足球' },
    { type: 'interest', content: '喜欢机械模型' },
  ), false)
  assert.equal(isDuplicateMemory(
    { type: 'interest', content: '喜欢足球' },
    { type: 'goal', content: '喜欢足球' },
  ), false)
})
