const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')

test('project introduction explains audience, service logic, functions and privacy boundary', () => {
  const html = read('docs/index.html')

  assert.match(html, /贵州县域乡村 9 至 16 岁留守儿童/)
  assert.match(html, /从一句话到一次现实关爱/)
  assert.match(html, /小星 AI 陪伴与成长记忆/)
  assert.match(html, /教师看到足够行动的信息/)
  assert.match(html, /产品边界写在设计里/)
  assert.match(html, /不做心理诊断/)
})

test('project introduction uses the approved poster and provides working local assets', () => {
  const html = read('docs/index.html')
  const css = read('docs/styles.css')
  const script = read('docs/main.js')
  const poster = path.join(root, 'docs/assets/shanyu-xingqi-poster.png')

  assert.match(html, /\.\/assets\/shanyu-xingqi-poster\.png/)
  assert.ok(fs.statSync(poster).size > 100_000)
  assert.match(css, /@media \(max-width: 720px\)/)
  assert.match(css, /prefers-reduced-motion/)
  assert.match(script, /data-open-poster/)
  assert.match(script, /IntersectionObserver/)
})

test('GitHub Pages workflow deploys the docs directory without exposing secrets', () => {
  const workflow = read('.github/workflows/pages.yml')
  const allSiteSource = [read('docs/index.html'), read('docs/main.js')].join('\n')

  assert.match(workflow, /actions\/upload-pages-artifact@v4/)
  assert.match(workflow, /path: docs/)
  assert.match(workflow, /actions\/deploy-pages@v4/)
  assert.doesNotMatch(allSiteSource, /sk-[A-Za-z0-9._-]{10,}/)
})
