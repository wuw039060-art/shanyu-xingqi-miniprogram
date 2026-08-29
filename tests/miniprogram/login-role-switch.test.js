const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '../..')

test('teacher and student role selector cannot overflow its rounded container', () => {
  const wxss = fs.readFileSync(path.join(root, 'miniprogram/pages/login/login.wxss'), 'utf8')

  assert.match(wxss, /\.role-switch\s*\{[^}]*overflow:\s*hidden/s)
  assert.match(wxss, /\.role-option\s*\{[^}]*box-sizing:\s*border-box/s)
  assert.match(wxss, /\.role-option\s*\{[^}]*width:\s*100%/s)
  assert.match(wxss, /\.role-option\s*\{[^}]*min-width:\s*0/s)
})
