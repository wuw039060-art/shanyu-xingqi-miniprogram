const assert = require('node:assert/strict')
const test = require('node:test')

const { getAgeTheme, GRADES } = require('../../miniprogram/utils/age-theme')

test('grade selector contains the eight supported grades in school order', () => {
  assert.deepEqual(GRADES, ['一年级', '二年级', '三年级', '四年级', '五年级', '初一', '初二', '初三'])
})

test('maps supported grades into three age themes', () => {
  assert.equal(getAgeTheme('一年级'), 'junior_playful')
  assert.equal(getAgeTheme('二年级'), 'junior_playful')
  assert.equal(getAgeTheme('三年级'), 'primary_warm')
  assert.equal(getAgeTheme('五年级'), 'primary_warm')
  assert.equal(getAgeTheme('初一'), 'middle_calm')
  assert.equal(getAgeTheme('初三'), 'middle_calm')
  assert.equal(getAgeTheme('六年级'), '')
})
