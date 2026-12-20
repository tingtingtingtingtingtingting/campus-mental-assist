const auth = require('../../../utils/auth')
const content = require('../../../utils/content')
const { PUBLISH_TAGS } = require('../../../utils/treeHoleOptions')

Page({
  data: {
    pageTitle: '发布树洞', pageSubtitle: '在这里，认真听见自己的心声',
    avatarUrl: '/images/icons/avatar.png', nickname: '', isAnonymous: true, textContent: '',
    selectedTag: '', tagOptions: PUBLISH_TAGS, imageFiles: [], uploadingImages: false,
    voiceFileId: '', voiceDurationSec: 0, recordStatus: '', isEditMode: false, topicId: '', version: null
  },
  onLoad(options) {
    const profile = auth.getSession()?.profile || {}
    this.setData({ nickname: profile.nickname || '', avatarUrl: wx.getStorageSync('userAvatarUrl') || '/images/icons/avatar.png' })
    if (options.topicId) this.loadTopic(options.topicId)
    this.recorder = wx.getRecorderManager()
    this.onRecordingStop = async result => {
      if (!this.active) return
      this.setData({ recordStatus: '上传语音中…' })
      this.uploadingVoice = true
      try {
        const file = await auth.upload(result.tempFilePath, 'TREE_VOICE')
        this.setData({ voiceFileId: file.id, voiceDurationSec: Math.round((file.durationMs || result.duration || 0) / 1000), recordStatus: '录音已保存' })
      } catch (error) { content.showError(error); this.setData({ recordStatus: '上传失败' }) }
      finally { this.uploadingVoice = false }
    }
    this.active = true
    this.recorder.onStop(this.onRecordingStop)
    this.recorder.onError(() => { if (this.active) this.setData({ recordStatus: '录音失败' }) })
  },
  onUnload() { this.active = false },
  async loadTopic(id) {
    try {
      const item = await content.request('/tree-posts/' + id)
      if (!item.isOwn || item.status === 'DELETED') throw new Error('该帖子不可编辑')
      const images = await Promise.all(item.images.map(async image => ({ fileID: image.mediaId, tempFilePath: await content.media(image.mediaId) })))
      this.setData({ topicId: id, version: item.version, isEditMode: true, pageTitle: '编辑树洞',
        textContent: item.content, selectedTag: item.tags[0] || '', isAnonymous: item.anonymous,
        imageFiles: images, voiceFileId: item.voiceMediaId || '', voiceDurationSec: Math.round((item.voiceDurationMs || 0) / 1000),
        recordStatus: item.voiceMediaId ? '已保存录音' : '' })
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
  onVoiceTouchStart() {
    if (this.uploadingVoice) return
    this.setData({ recordStatus: '录音中…松手结束' })
    this.recorder.start({ duration: 60000, format: 'mp3' })
  },
  onVoiceTouchEnd() { this.recorder.stop() },
  clearVoice() { this.setData({ voiceFileId: '', voiceDurationSec: 0, recordStatus: '' }) },
  async formSubmit() {
    if (this.saving || this.data.uploadingImages || this.uploadingVoice) return
    const body = {
      content: this.data.textContent.trim(), tags: this.data.selectedTag ? [this.data.selectedTag] : [],
      imageMediaIds: this.data.imageFiles.map(item => item.fileID), voiceMediaId: this.data.voiceFileId || null,
      anonymous: this.data.isAnonymous
    }
    if (!body.content && !body.imageMediaIds.length && !body.voiceMediaId) {
      content.showError(new Error('请填写文字、图片或录音'))
      return
    }
    this.saving = true
    try {
      if (this.data.isEditMode) {
        await content.request('/tree-posts/' + this.data.topicId, 'PATCH', { ...body, version: this.data.version })
      } else await content.request('/tree-posts', 'POST', body)
      wx.showToast({ title: '保存成功', icon: 'success' })
      wx.navigateBack()
    } catch (error) { content.showError(error) }
    finally { this.saving = false }
  }
})
