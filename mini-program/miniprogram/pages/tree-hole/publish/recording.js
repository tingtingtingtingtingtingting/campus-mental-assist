const auth = require('../../../utils/auth')

function waveFromAudio(audio) {
  const frames = audio.length
  const rate = audio.sampleRate
  if (!frames || !rate || !audio.numberOfChannels || frames > rate * 60) {
    throw new Error('录音为空或超过 60 秒')
  }
  const buffer = new ArrayBuffer(44 + frames * 2)
  const view = new DataView(buffer)
  const tag = (offset, name) => {
    for (let i = 0; i < name.length; i++) view.setUint8(offset + i, name.charCodeAt(i))
  }
  tag(0, 'RIFF')
  view.setUint32(4, buffer.byteLength - 8, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, frames * 2, true)
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i))
  for (let i = 0; i < frames; i++) {
    let sum = 0
    for (const channel of channels) sum += channel[i]
    const sample = Math.max(-1, Math.min(1, sum / channels.length))
    view.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true)
  }
  return buffer
}

async function uploadRecording(path, simulator) {
  if (!simulator) return auth.upload(path, 'TREE_VOICE')
  const fs = wx.getFileSystemManager()
  const bytes = await new Promise((resolve, reject) => fs.readFile({
    filePath: path, success: result => resolve(result.data), fail: reject
  }))
  const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 12))
  const tag = (offset, length) => String.fromCharCode(...header.subarray(offset, offset + length))
  const wav = tag(0, 4) === 'RIFF' && tag(8, 4) === 'WAVE'
  const mp3 = tag(0, 3) === 'ID3' || (header[0] === 255 && (header[1] & 230) === 226)
  if (wav || mp3) return auth.upload(path, 'TREE_VOICE')

  let context
  let decoded
  try {
    context = wx.createWebAudioContext()
    decoded = await new Promise((resolve, reject) => {
      const task = context.decodeAudioData(bytes, resolve, reject)
      if (task && task.then) task.then(resolve, reject)
    })
  } catch {
    throw new Error('当前工具无法解码这段录音，可重新录制或导入 MP3、WAV 文件')
  } finally {
    if (context && context.close) await context.close()
  }
  const data = waveFromAudio(decoded)
  const filePath = wx.env.USER_DATA_PATH + '/tree-recording-' + Date.now() + '.wav'
  await new Promise((resolve, reject) => fs.writeFile({ filePath, data, success: resolve, fail: reject }))
  try {
    return await auth.upload(filePath, 'TREE_VOICE')
  } finally {
    fs.unlink({ filePath, fail() {} })
  }
}

module.exports = { uploadRecording }
