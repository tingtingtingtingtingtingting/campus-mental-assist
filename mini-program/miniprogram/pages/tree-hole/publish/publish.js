const { uploadRecording } = require('./recording')
const auth = require('../../../utils/auth')
const content = require('../../../utils/content')
const { PUBLISH_TAGS } = require('../../../utils/treeHoleOptions')

Page({
  data: {
    pageTitle: '发布树洞', pageSubtitle: '在这里，认真听见自己的心声',
    avatarUrl: '/images/icons/avatar.png', nickname: '', isAnonymous: true, textContent: '',
    selectedTag: '', tagOptions: PUBLISH_TAGS, imageFiles: [], uploadingImages: false,
    voiceFileId: '', voiceDurationSec: 0, recordStatus: '', voicePhase: 'idle', isDevtools: false, previewPath: '', isEditMode: false, topicId: '', version: null
  },
  onLoad(options) {
    const profile = auth.getSession()?.profile || {}
    this.setData({ nickname: profile.nickname || '', avatarUrl: wx.getStorageSync('userAvatarUrl') || '/images/icons/avatar.png' })
    if (options.topicId) this.loadTopic(options.topicId)
    const device = wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync()
    this.setData({ isDevtools: device.platform === 'devtools' })
    this.active = true
    this.recorder = wx.getRecorderManager()
    this.recorder.onStart(() => {
      if (this.active && this.data.voicePhase === 'starting') {
        this.setData({ voicePhase: 'recording', recordStatus: '录音中，点击结束' })
      }
    })
    this.recorder.onStop(result => {
      if (!this.active || !['recording', 'starting', 'stopping'].includes(this.data.voicePhase)) return
      this.setData({
        previewPath: result.tempFilePath, voiceFileId: '', voicePhase: 'idle',
        voiceDurationSec: Math.round((result.duration || 0) / 1000), recordStatus: ''
      })
    })
    this.recorder.onError(error => {
      if (!this.active || this.data.voicePhase === 'idle') return
      this.setData({ voicePhase: 'idle', recordStatus: '录音失败，请检查麦克风权限后重试。' })
      if (/auth|permission|denied/i.test(error.errMsg || '')) {
        wx.showModal({ title: '需要麦克风权限', content: '开启录音权限后即可录制树洞语音。',
          confirmText: '去设置', success: res => { if (res.confirm) wx.openSetting({}) } })
      }
    })
  },
  onHide() {
    if (this.audio) this.audio.stop()
    if (this.data.voicePhase === 'recording') this.stopRecording()
  },
  onUnload() {
    this.active = false
    if (['starting', 'recording'].includes(this.data.voicePhase)) this.recorder.stop()
    if (this.audio) this.audio.destroy()
  },
  async loadTopic(id) {
    try {
      const item = await content.request('/tree-posts/' + id)
      if (!item.isOwn || item.status === 'DELETED') throw new Error('该帖子不可编辑')
      const images = await Promise.all(item.images.map(async image => ({ fileID: image.mediaId, tempFilePath: await content.media(image.mediaId) })))
      this.setData({ topicId: id, version: item.version, isEditMode: true, pageTitle: '编辑树洞',
        textContent: item.content, selectedTag: item.tags[0] || '', isAnonymous: item.anonymous,
        imageFiles: images, voiceFileId: item.voiceMediaId || '', voiceDurationSec: Math.round((item.voiceDurationMs || 0) / 1000),
        recordStatus: '' })
    } catch (error) { content.showError(error); wx.navigateBack() }
  },
  onTextInput(event) { this.setData({ textContent: event.detail.value }) },
  getTextAreaContent(event) { this.onTextInput(event) },
  selectTag(event) { const tag = event.currentTarget.dataset.tag; this.setData({ selectedTag: tag === this.data.selectedTag ? '' : tag }) },
  toggleAnonymous(event) { this.setData({ isAnonymous: event.detail.value }) },
  onChooseAvatar() { wx.showToast({ title: '请在个人资料中修改头像', icon: 'none' }) },
  onNicknameInput(event) { this.setData({ nickname: event.detail.value }) },
  onNicknameBlur(event) { this.onNicknameInput(event) },
  chooseImage() {
    const count = 6 - this.data.imageFiles.length
    if (count <= 0 || this.data.uploadingImages) return
    wx.chooseMedia({ count, mediaType: ['image'], success: async result => {
      this.setData({ uploadingImages: true })
      try {
        const images = [...this.data.imageFiles]
        for (const image of result.tempFiles) {
          const file = await auth.upload(image.tempFilePath, 'TREE_IMAGE')
          images.push({ fileID: file.id, tempFilePath: image.tempFilePath })
          this.setData({ imageFiles: [...images] })
        }
      } catch (error) { content.showError(error) }
      finally { this.setData({ uploadingImages: false }) }
    } })
  },
  removeImg(event) { const images = [...this.data.imageFiles]; images.splice(event.currentTarget.dataset.index, 1); this.setData({ imageFiles: images }) },
  previewImg(event) {
    const urls = this.data.imageFiles.map(item => item.tempFilePath)
    wx.previewImage({ current: urls[event.currentTarget.dataset.index], urls })
  },
  toggleRecording() {
    if (this.data.voicePhase === 'recording') return this.stopRecording()
    if (this.data.voicePhase !== 'idle') return
    if (this.audio) this.audio.stop()
    this.setData({ voicePhase: 'starting', recordStatus: '正在开启麦克风…' })
    this.recorder.start({ duration: 60000, format: 'mp3', sampleRate: 16000,
      numberOfChannels: 1, encodeBitRate: 48000 })
  },
  stopRecording() {
    this.setData({ voicePhase: 'stopping', recordStatus: '正在保存录音…' })
    this.recorder.stop()
  },
  importVoice() {
    if (this.data.voicePhase !== 'idle') return
    wx.chooseMessageFile({
      count: 1, type: 'file', extension: ['mp3', 'wav'],
      success: result => {
        if (this.active && result.tempFiles.length) this.setData({
          previewPath: result.tempFiles[0].path, voiceFileId: '', voiceDurationSec: 0, recordStatus: ''
        })
      },
      fail: error => {
        if (!/cancel/i.test(error.errMsg || '')) content.showError(new Error('无法选择音频文件'))
      }
    })
  },
  async previewVoice() {
    if (this.data.playing) return this.audio.stop()
    const path = this.data.previewPath || await content.media(this.data.voiceFileId)
    if (!this.active) return
    if (!path) return content.showError(new Error('语音暂时无法加载'))
    if (!this.audio) {
      this.audio = wx.createInnerAudioContext()
      const stopped = () => { if (this.active) this.setData({ playing: false }) }
      this.audio.onPlay(() => { if (this.active) this.setData({ playing: true }) })
      this.audio.onEnded(stopped)
      this.audio.onStop(stopped)
      this.audio.onError(() => {
        stopped()
        content.showError(new Error('无法播放此音频'))
      })
    }
    this.audio.src = path
    this.audio.play()
  },
  clearVoice() {
    if (this.audio) this.audio.stop()
    this.setData({ previewPath: '', voiceFileId: '', voiceDurationSec: 0, recordStatus: '' })
  },
  async formSubmit() {
    if (this.saving || this.data.uploadingImages || this.data.voicePhase !== 'idle') return
    const body = {
      content: this.data.textContent.trim(), tags: this.data.selectedTag ? [this.data.selectedTag] : [],
      imageMediaIds: this.data.imageFiles.map(item => item.fileID), voiceMediaId: this.data.voiceFileId || null,
      anonymous: this.data.isAnonymous
    }
    if (!body.content && !body.imageMediaIds.length && !body.voiceMediaId && !this.data.previewPath) {
      content.showError(new Error('请填写文字、图片或录音'))
      return
    }
    this.saving = true
    this.setData({ voicePhase: 'submitting', recordStatus: '' })
    if (this.audio) this.audio.stop()
    try {
      if (!body.voiceMediaId && this.data.previewPath) {
        const file = await uploadRecording(this.data.previewPath, this.data.isDevtools)
        body.voiceMediaId = file.id
        this.setData({ voiceFileId: file.id })
      }
      if (this.data.isEditMode) {
        await content.request('/tree-posts/' + this.data.topicId, 'PATCH', { ...body, version: this.data.version })
      } else await content.request('/tree-posts', 'POST', body)
      wx.showToast({ title: '保存成功', icon: 'success' })
      wx.navigateBack()
    } catch (error) {
      const message = error.message || error.errMsg || '发布失败，请重试'
      this.setData({ recordStatus: message })
      content.showError(new Error(message))
    } finally {
      this.saving = false
      if (this.active) this.setData({ voicePhase: 'idle' })
    }
  }
})
