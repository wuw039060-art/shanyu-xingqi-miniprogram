const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')

test('project introduction uses the approved 6–16 service scope and explains the care model', () => {
  const html = read('docs/index.html')

  assert.match(html, /贵州县域乡村 6–16 岁留守儿童/)
  assert.doesNotMatch(html, /贵州县域乡村 9\s*至\s*16 岁留守儿童/)
  assert.match(html, /从一句话到一次现实关爱/)
  assert.match(html, /小星 AI 陪伴与成长记忆/)
  assert.match(html, /教师看到足够行动的信息/)
  assert.match(html, /产品边界写在设计里/)
  assert.match(html, /不做心理诊断/)
})

test('README and product-facing source use the Shanyu Xingqi product name consistently', () => {
  const files = [
    'README.md',
    'package.json',
    'project.private.config.example.json',
    'miniprogram/app.json',
    'miniprogram/sitemap.json',
    'miniprogram/pages/login/login.wxml',
    'miniprogram/pages/onboarding/onboarding.wxml',
    'miniprogram/pages/demo/demo.wxml',
    'miniprogram/pages/family-letter-view/family-letter-view.wxml',
    'miniprogram/pages/family-letter-view/family-letter-view.js',
    'cloudfunctions/chatService/safety/classifier.js',
    'cloudfunctions/chatService/memory/extractor.js',
    'docs/database-schema.md',
  ]

  assert.match(read('README.md'), /# 山隅星栖/)
  assert.equal(JSON.parse(read('package.json')).name, 'shanyu-xingqi-miniprogram')
  const retiredProductName = new RegExp(['山隅星', '途'].join(''))
  files.forEach((file) => assert.doesNotMatch(read(file), retiredProductName, `${file} contains the retired product name`))
})

test('README and introduction page local links resolve to tracked project files', () => {
  const html = read('docs/index.html')
  const readme = read('README.md')
  const htmlReferences = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1])
  const htmlIds = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]))

  htmlReferences.forEach((reference) => {
    if (reference.startsWith('#')) {
      assert.ok(htmlIds.has(reference.slice(1)), `missing HTML anchor ${reference}`)
      return
    }
    if (/^(?:https?:|mailto:)/.test(reference)) return
    const localPath = reference.split(/[?#]/)[0]
    assert.ok(fs.existsSync(path.resolve(root, 'docs', localPath)), `missing HTML resource ${reference}`)
  })

  for (const match of readme.matchAll(/\]\(([^)]+)\)/g)) {
    const reference = match[1].trim().replace(/^<|>$/g, '')
    if (/^(?:https?:|mailto:|#)/.test(reference)) continue
    const localPath = reference.split('#')[0]
    if (!localPath) continue
    assert.ok(fs.existsSync(path.resolve(root, decodeURIComponent(localPath))), `missing README resource ${reference}`)
  }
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
