const { AppError } = require('../lib/errors')

function createSubscribeMessenger(cloud, config) {
  return {
    async send({ touser, page, alert }) {
      if (!config.templateId) {
        throw new AppError('ALERT_TEMPLATE_NOT_CONFIGURED', '红色预警订阅模板尚未配置。')
      }

      const fields = {
        [config.levelField || 'thing1']: { value: '红色紧急预警' },
        [config.studentField || 'thing2']: {
          value: `${alert.studentNickname}${alert.studentGrade ? ` ${alert.studentGrade}` : ''}`.slice(0, 20),
        },
        [config.timeField || 'time3']: { value: formatTime(new Date()) },
        [config.actionField || 'thing4']: { value: '请立即进入小程序人工确认' },
      }

      return cloud.openapi.subscribeMessage.send({
        touser,
        templateId: config.templateId,
        page,
        data: fields,
        miniprogramState: config.miniprogramState || 'trial',
        lang: 'zh_CN',
      })
    },
  }
}

function formatTime(date) {
  const pad = (value) => String(value).padStart(2, '0')
  const chinaTime = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  return `${chinaTime.getUTCFullYear()}-${pad(chinaTime.getUTCMonth() + 1)}-${pad(chinaTime.getUTCDate())} ${pad(chinaTime.getUTCHours())}:${pad(chinaTime.getUTCMinutes())}`
}

module.exports = { createSubscribeMessenger }
