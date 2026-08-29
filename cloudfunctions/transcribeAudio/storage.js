const { AppError } = require('./lib/errors')

function createStorage(cloud) {
  return {
    async getTemporaryUrl(fileId) {
      const result = await cloud.getTempFileURL({ fileList: [fileId] })
      const item = result.fileList?.[0]
      if (!item || item.status !== 0 || !item.tempFileURL) {
        throw new AppError('AUDIO_URL_FAILED', '暂时无法读取这段录音。')
      }
      return item.tempFileURL
    },

    async delete(fileId) {
      await cloud.deleteFile({ fileList: [fileId] })
    },
  }
}

module.exports = { createStorage }
