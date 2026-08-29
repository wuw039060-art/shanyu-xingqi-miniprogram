const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')

function collectTests(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name)
    if (entry.isDirectory()) return collectTests(absolutePath)
    return entry.name.endsWith('.test.js') ? [absolutePath] : []
  })
}

const tests = collectTests(path.join(root, 'tests')).sort()
const result = spawnSync(process.execPath, ['--test', ...tests], {
  cwd: root,
  stdio: 'inherit',
})

process.exit(result.status === null ? 1 : result.status)
