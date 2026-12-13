var that
const db = wx.cloud.database()
const analytics = require('../../../utils/analytics')
const userProfile = require('../../../utils/userProfile')
const { PUBLISH_TAGS } = require('../../../utils/treeHoleOptions')

const DEFAULT_AVATAR = 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0'
const ANONYMOUS_NAME = '匿名用户'

Page({
  data: {
    canIUse: wx.canIUse('button.open-type.getUserInfo'),
    content: '',
    textContent: '',
    imageFiles: [],
    uploadingImages: false,
    voiceFileId: '',
    voiceDurationSec: 0,
    recordStatus: '',
    user: {
      avatarUrl: '',
      nickName: ''
    },
    isLike: false,
    avatarUrl: DEFAULT_AVATAR,
    nickname: '',
    isAnonymous: false,
    defaultAvatar: DEFAULT_AVATAR,
    anonymousName: ANONYMOUS_NAME,
    tagOptions: PUBLISH_TAGS,
    selectedTag: '',
    isEditMode: false,
    topicId: '',
    pageTitle: '写下此刻的心事',
    pageSubtitle: '支持文字、图片和语音，也可以切换为匿名身份发布'
  },

  onLoad: function (options = {}) {
    that = this
    that.jugdeUserLogin()
    that.loadUserInfo()
    if (options.topicId) {
      this.setData({
        isEditMode: true,
        topicId: options.topicId,
        pageTitle: '编辑这条倾诉',
        pageSubtitle: '修改文字、图片、标签或匿名展示后重新保存'
      })
      this.loadTopicDetail(options.topicId)
    }
    that._recorder = wx.getRecorderManager()
    that._recorder.onStop((res) => {
      const sec = Math.round((res.duration || 0) / 1000)
      if (sec < 1) {
        that.setData({ recordStatus: '录音过短' })
        return
      }
      that.setData({ recordStatus: '上传语音中…' })
      const path = res.tempFilePath
      const cloudPath = `treeHole/voice/${Date.now()}_${Math.floor(Math.random() * 10000)}.mp3`
      wx.cloud.uploadFile({
        cloudPath,
        filePath: path,
        success: (up) => {
          that.setData({
            voiceFileId: up.fileID,
            voiceDurationSec: sec,
            recordStatus: '已录制 ' + sec + ' 秒'
          })
        },
        fail: () => {
          that.setData({ recordStatus: '上传失败' })
        }
      })
    })
    that._recorder.onError(() => {
      that.setData({ recordStatus: '录音失败' })
    })
  },

  onVoiceTouchStart() {
    this.setData({ recordStatus: '录音中…松手结束' })
    this._recorder.start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3'
    })
  },

  onVoiceTouchEnd() {
    this._recorder.stop()
  },

  clearVoice() {
    this.setData({ voiceFileId: '', voiceDurationSec: 0, recordStatus: '' })
  },

  loadTopicDetail(topicId) {
    db.collection('topic').doc(topicId).get({
      success: (res) => {
        const topic = res.data || {}
        const user = topic.user || {}
        const isAnonymous = !!user.isAnonymous
        this.setData({
          content: topic.content || '',
          textContent: topic.content || '',
          imageFiles: (topic.images || []).map((fileID) => ({ fileID })),
          voiceFileId: topic.voice_file_id || '',
          voiceDurationSec: topic.voice_duration_sec || 0,
          recordStatus: topic.voice_file_id ? `已录制 ${topic.voice_duration_sec || 0} 秒` : '',
          selectedTag: (topic.tags && topic.tags[0]) || '',
          isAnonymous,
          avatarUrl: isAnonymous ? DEFAULT_AVATAR : (user.avatarUrl || this.data.avatarUrl),
          nickname: isAnonymous ? ANONYMOUS_NAME : (user.nickName || this.data.nickname),
          'user.avatarUrl': user.avatarUrl || '',
          'user.nickName': user.nickName || ''
        })
      },
      fail: () => {
        wx.showToast({ title: '帖子读取失败', icon: 'none' })
      }
    })
  },

  getTextAreaContent: function(event) {
    const value = event.detail.value || ''
    that.setData({
      content: value,
      textContent: value
    })
  },

  onTextInput: function(event) {
    const value = event.detail.value || ''
    that.setData({
      content: value,
      textContent: value
    })
  },

  toggleAnonymous: function(event) {
    this.setData({
      isAnonymous: !!event.detail.value
    })
  },

  selectTag: function(event) {
    const tag = event.currentTarget.dataset.tag || ''
    this.setData({
      selectedTag: this.data.selectedTag === tag ? '' : tag
    })
  },

  chooseImage: function() {
    if (this.data.uploadingImages) {
      wx.showToast({ title: '图片上传中', icon: 'none' })
      return
    }

    const remainCount = 6 - this.data.imageFiles.length
    if (remainCount <= 0) {
      wx.showToast({ title: '最多上传6张图片', icon: 'none' })
      return
    }

    wx.chooseImage({
      count: remainCount,
      success: async (res) => {
        const tempFilePaths = res.tempFilePaths || []
        if (!tempFilePaths.length) return

        this.setData({ uploadingImages: true })

        const uploaded = await Promise.all(tempFilePaths.map((filePath) => this.uploadSingleImage(filePath)))
        const successFiles = uploaded.filter(Boolean)
        const imageFiles = this.data.imageFiles.concat(successFiles).slice(0, 6)

        this.setData({
          imageFiles,
          uploadingImages: false
        })

        if (successFiles.length < tempFilePaths.length) {
          wx.showToast({ title: '部分图片上传失败', icon: 'none' })
          return
        }

        wx.showToast({ title: '图片已添加', icon: 'success' })
      },
      fail: () => {
        this.setData({ uploadingImages: false })
      }
    })
  },

  uploadSingleImage(filePath) {
    return new Promise((resolve) => {
      wx.cloud.uploadFile({
        cloudPath: this.buildImageCloudPath(filePath),
        filePath,
        success: (res) => {
          resolve({
            tempFilePath: filePath,
            fileID: res.fileID
          })
        },
        fail: () => resolve(null)
      })
    })
  },

  buildImageCloudPath(filePath) {
    const ext = (filePath.match(/\.[^.]+$/) || ['.png'])[0]
    return `treeHole/images/${Date.now()}_${Math.floor(Math.random() * 10000)}${ext}`
  },

  formSubmit: function(e) {
    const that = this
    userProfile.checkCanPost(function (allowed) {
      if (!allowed) return
      that._doFormSubmit(e)
    })
  },

  _doFormSubmit: function(e) {
    const content = (e.detail.value['input-content'] || this.data.textContent || '').trim()
    const imageIds = this.data.imageFiles.map((item) => item.fileID).filter(Boolean)

    this.setData({
      content,
      textContent: content
    })

    if (this.data.uploadingImages) {
      wx.showToast({ title: '图片仍在上传中', icon: 'none' })
      return
    }

    if (!this.data.canIUse) {
      this.jugdeUserLogin()
      return
    }

    if (!content && !imageIds.length && !this.data.voiceFileId) {
      wx.showToast({
        icon: 'none',
        title: '写点文字、发张图片或录一段语音'
      })
      return
    }

    const payload = {
      content,
      images: imageIds,
      user: this.getPublishUser(),
      tags: this.data.selectedTag ? [this.data.selectedTag] : []
    }

    if (this.data.isEditMode && this.data.topicId) {
      this.updateTopic(payload)
      return
    }

    this.saveDataToServer(payload)
  },

  getPublishUser() {
    if (this.data.isAnonymous) {
      return {
        avatarUrl: DEFAULT_AVATAR,
        nickName: ANONYMOUS_NAME,
        isAnonymous: true
      }
    }

    const avatarUrl = this.data.avatarUrl || DEFAULT_AVATAR
    const nickName = (this.data.nickname || '').trim() || ANONYMOUS_NAME

    return {
      avatarUrl,
      nickName,
      isAnonymous: false
    }
  },

  updateTopic(payload) {
    wx.showLoading({ title: '保存中', mask: true })
    wx.cloud.callFunction({
      name: 'update_topic',
      data: {
        topicId: this.data.topicId,
        content: payload.content,
        images: payload.images,
        tags: payload.tags,
        user: payload.user,
        voice_file_id: this.data.voiceFileId || '',
        voice_duration_sec: this.data.voiceDurationSec || 0
      },
      success: (res) => {
        if (res.result?.code !== 200) {
          wx.showToast({ title: res.result?.message || '保存失败', icon: 'none' })
          return
        }
        wx.showToast({ title: '已保存修改', icon: 'success' })
        setTimeout(() => {
          wx.navigateBack({ delta: 1 })
        }, 1200)
      },
      fail: (err) => {
        wx.showToast({ title: err?.result?.message || '保存失败', icon: 'none' })
      },
      complete: () => {
        wx.hideLoading()
      }
    })
  },

  saveDataToServer: function(payload) {
    var date = new Date().getTime()
    db.collection('topic').add({
      data: {
        content: payload.content,
        date: date,
        images: payload.images,
        tags: payload.tags,
        user: payload.user,
        isLike: that.data.isLike,
        voice_file_id: that.data.voiceFileId || '',
        voice_duration_sec: that.data.voiceDurationSec || 0
      },
      success: function() {
        analytics.log('tree_publish', {
          hasVoice: !!that.data.voiceFileId,
          hasImage: payload.images.length > 0,
          anonymous: !!payload.user.isAnonymous
        })
        that.saveToHistoryServer(payload)
        that.setData({
          content: '',
          textContent: '',
          imageFiles: [],
          voiceFileId: '',
          voiceDurationSec: 0,
          recordStatus: '',
          selectedTag: ''
        })
        that.showTipAndSwitchTab()
      }
    })
  },

  showTipAndSwitchTab: function() {
    wx.showToast({
      title: '新增记录成功',
    })
    wx.navigateBack({
      delta: 1
    })
  },

  removeImg: function(event) {
    var position = event.currentTarget.dataset.index
    const imageFiles = this.data.imageFiles.slice()
    imageFiles.splice(position, 1)
    this.setData({ imageFiles })
  },

  previewImg: function(e) {
    var index = e.currentTarget.dataset.index
    const urls = this.data.imageFiles.map((item) => item.tempFilePath || item.fileID).filter(Boolean)
    wx.previewImage({
      current: urls[index],
      urls
    })
  },

  saveToHistoryServer: function(payload) {
    db.collection('history').add({
      data: {
        content: payload.content,
        date: new Date(),
        images: payload.images,
        tags: payload.tags,
        user: payload.user,
        isLike: that.data.isLike,
        voice_file_id: that.data.voiceFileId || '',
        voice_duration_sec: that.data.voiceDurationSec || 0
      },
      fail: console.error
    })
  },

  jugdeUserLogin: function() {
    wx.getSetting({
      success(res) {
        if (res.authSetting['scope.userInfo']) {
          wx.getUserInfo({
            success: function(res) {
              that.setData({
                user: res.userInfo
              })
            }
          })
        }
      }
    })
  },

  onChooseAvatar(e) {
    const { avatarUrl } = e.detail
    this.setData({
      avatarUrl: avatarUrl,
      'user.avatarUrl': avatarUrl
    })
    this.saveUserInfo()
  },

  onNicknameInput(e) {
    const nickname = e.detail.value
    this.setData({
      nickname: nickname,
      'user.nickName': nickname
    })
  },

  onNicknameBlur(e) {
    const nickname = e.detail.value
    this.setData({
      nickname: nickname,
      'user.nickName': nickname
    })
    this.saveUserInfo()
  },

  loadUserInfo() {
    try {
      const savedAvatarUrl = wx.getStorageSync('userAvatarUrl')
      const savedNickname = wx.getStorageSync('userNickname')

      if (savedAvatarUrl) {
        this.setData({
          avatarUrl: savedAvatarUrl,
          'user.avatarUrl': savedAvatarUrl
        })
      }

      if (savedNickname) {
        this.setData({
          nickname: savedNickname,
          'user.nickName': savedNickname
        })
      }
    } catch (error) {
      console.error('树洞页面加载用户信息失败:', error)
    }
  },

  saveUserInfo() {
    try {
      wx.setStorageSync('userAvatarUrl', this.data.avatarUrl)
      wx.setStorageSync('userNickname', this.data.nickname)
    } catch (error) {
      console.error('树洞页面保存用户信息失败:', error)
    }
  },

  onShareAppMessage: function() {}
})
