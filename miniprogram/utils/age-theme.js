const GRADES = Object.freeze(['一年级', '二年级', '三年级', '四年级', '五年级', '初一', '初二', '初三'])

function getAgeTheme(grade) {
  if (['一年级', '二年级'].includes(grade)) return 'junior_playful'
  if (['三年级', '四年级', '五年级'].includes(grade)) return 'primary_warm'
  if (['初一', '初二', '初三'].includes(grade)) return 'middle_calm'
  return ''
}

module.exports = { GRADES, getAgeTheme }
