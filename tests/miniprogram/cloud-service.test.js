const assert = require('node:assert/strict')
const test = require('node:test')

test('turns CloudBase not-enabled transport failure into a short actionable message', async () => {
  const originalWx = global.wx
  global.wx = {
    cloud: {
      async callFunction() {
        throw {
          errCode: -601034,
          errMsg: 'cloud.callFunction:fail Error: errCode: -601034 | errMsg: 没有权限，请先开通云开发或者云托管',
        }
      },
    },
  }
  delete require.cache[require.resolve('../../miniprogram/services/cloud')]
  const { callCloud } = require('../../miniprogram/services/cloud')

  await assert.rejects(
    () => callCloud('authService', { action: 'getSession' }),
    (error) => error.code === 'CLOUD_NOT_ENABLED'
      && error.message === '小程序云开发尚未开通，请联系项目管理员。',
  )

  global.wx = originalWx
})
