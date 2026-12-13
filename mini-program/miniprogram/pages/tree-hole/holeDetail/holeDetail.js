var that
const app = getApp()
// const db = wx.cloud.database()  // 云开发已过期，暂时注释;
const userProfile = require('../../../utils/userProfile')

// ========== 你的模拟数据，适配树洞详情页结构 ==========
const MOCK_DATA = {
  textContent: "最近一直在赶项目和准备面试，每天都睡不好，明明已经很努力了，但还是会忍不住怀疑自己是不是不够好。",
  selectedTag: "焦虑",
  // 模拟图片，用网络图占位展示
  imageFiles: [
    { tempFilePath: "https://picsum.photos/id/237/300/300", fileID: "mock_img_01" },
    { tempFilePath: "https://picsum.photos/id/239/300/300", fileID: "mock_img_02" }
  ],
  voiceFileId: "mock_voice_001",
  voiceDurationSec: 24,
  recordStatus: "已录制 24 秒"
}
// 模拟评论列表
const MOCK_REPLAYS = [
  {
    _id: "r1",
    content: "我也经常这样，慢慢来，你已经很棒啦，不要给自己太大压力。",
    date: new Date(Date.now() - 1000 * 60 * 12), // 12分钟前
    r_id: "mock_topic_01",
    commentOpenid: "mock_openid_002",
    user: {
      isAnonymous: false,
      nickName: "小星星",
      avatarUrl: "https://picsum.photos/id/1027/100/100"
    }
  },
  {
    _id: "r2",
    content: "允许自己偶尔疲惫，不用一直紧绷着，好好休息一下吧💛",
    date: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2小时前
    r_id: "mock_topic_01",
    commentOpenid: "mock_openid_003",
    user: {
      isAnonymous: true
    }
  }
]

function formatReplayTime(value) {
  if (!value) return '时间未知'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '时间未知'

  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  const hour = `${date.getHours()}`.padStart(2, '0')
  const minute = `${date.getMinutes()}`.padStart(2, '0')
  return `${month}-${day} ${hour}:${minute}`
}

Page({

  /**
   * 页面的初始数据
   */
  data: {
    topic: {},
    id: '',
    openid: '',
    isLike: false,
    content: '',
    user: {},
    voicePlayUrl: '',
    voiceDurationSec: 0,
    replays: [],
    currentOpenid: '',
    canManageTopic: false
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function(options) {
    that = this;
    that.ensureOpenid()
    that.loadUserProfile()
    if (that.data.id == '') {
      that.data.id = options.id;
      that.data.openid = options.openid;
    }

    // ===================== 模拟数据分支（预览用） =====================
    // 构造页面需要的 topic 对象，和云数据库返回结构对齐
    const mockTopic = {
      _openid: "mock_owner_openid",
      date: Date.now(), // 时间戳，你原有“xx分钟前”计算逻辑直接复用
      content: MOCK_DATA.textContent,
      images: MOCK_DATA.imageFiles.map(img => img.tempFilePath),
      voice_file_id: MOCK_DATA.voiceFileId,
      voice_duration_sec: MOCK_DATA.voiceDurationSec,
      user: {
        isAnonymous: false,
        nickName: "树洞投稿者",
        avatarUrl: "https://picsum.photos/id/1005/100/100"
      },
      hidden: false
    }

    // 时间差计算（复用你原来的 刚刚/几分钟前 逻辑）
    var minute = 1 * 60;
    var hour = minute * 60;
    var day = hour * 24;
    var halfamonth = day * 15;
    var month = day * 30;
    var year = month * 12;
    var date = mockTopic.date / 1000;
    var now = new Date().getTime() / 1000;
    var diffValue = now - date;
    var yearC = diffValue / year;
    var monthC = diffValue / month;
    var weekC = diffValue / (7 * day);
    var dayC = diffValue / day;
    var hourC = diffValue / hour;
    var minC = diffValue / minute;
    if (yearC >= 1) {
      mockTopic.date = "" + parseInt(yearC) + "年前";
    }
    else if (monthC >= 1) {
      mockTopic.date = "" + parseInt(monthC) + "月前";
    }
    else if (weekC >= 1) {
      mockTopic.date = "" + parseInt(weekC) + "周前";
    }
    else if (dayC >= 1) {
      mockTopic.date = "" + parseInt(dayC) + "天前";
    }
    else if (hourC >= 1) {
      mockTopic.date = "" + parseInt(hourC) + "小时前";
    }
    else if (minC >= 1) {
      mockTopic.date = "" + parseInt(minC) + "分钟前";
    } else {
      mockTopic.date = "刚刚";
    }

    that.setData({
      topic: mockTopic,
      // currentOpenid 和帖子主人不一致，所以【管理】按钮默认不出现
      canManageTopic: false,
      voiceDurationSec: MOCK_DATA.voiceDurationSec,
      // 模拟语音临时url（随便一个mp3，如果你不想语音可以删掉这行）
      voicePlayUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"
    })

    // 加载模拟评论
    const mockReplays = MOCK_REPLAYS.map((item) => ({
      ...item,
      displayTime: formatReplayTime(item.date),
      canDelete: false
    }))
    that.setData({
      replays: mockReplays
    })

    // ===================== 下面是原来云数据库代码，暂时注释 =====================
    /*
    // 获取话题信息
    db.collection('topic').doc(that.data.id).get({
      success: function(res) {
        var tem = res.data;
        if (!tem || tem.hidden) {
          wx.showToast({ title: '内容已下架', icon: 'none' })
          setTimeout(function () {
            wx.navigateBack({ delta: 1 })
          }, 1500)
          return
        }
        var minute = 1 * 60;
        var hour = minute * 60;
        var day = hour * 24;
        var halfamonth = day * 15;
        var month = day * 30;
        var year = month * 12;

        var date = tem.date / 1000;
        var now = new Date().getTime() / 1000;
        var diffValue = now - date;
        console.log(diffValue)
        console.log(month)
        var yearC = diffValue / year;
        var monthC = diffValue / month;
        var weekC = diffValue / (7 * day);
        var dayC = diffValue / day;
        var hourC = diffValue / hour;
        var minC = diffValue / minute;

        if (yearC >= 1) {
          console.log(yearC)
          tem.date = "" + parseInt(yearC) + "年前";
        }
        else if (monthC >= 1) {
          console.log(monthC)
          tem.date = "" + parseInt(monthC) + "月前";
        }
        else if (weekC >= 1) {
          tem.date = "" + parseInt(weekC) + "周前";
        }
        else if (dayC >= 1) {
          tem.date = "" + parseInt(dayC) + "天前";
        }
        else if (hourC >= 1) {
          tem.date = "" + parseInt(hourC) + "小时前";
        }
        else if (minC >= 1) {
          tem.date = "" + parseInt(minC) + "分钟前";
        } else {
          tem.date = "刚刚";
        }

        that.data.topic = tem;
        console.log("************************" + tem)
        that.setData({
          topic: that.data.topic,
          canManageTopic: !!that.data.currentOpenid && that.data.topic._openid === that.data.currentOpenid
        })
        if (tem.voice_file_id) {
          wx.cloud.getTempFileURL({
            fileList: [tem.voice_file_id],
            success(r) {
              const u = r.fileList && r.fileList[0] && r.fileList[0].tempFileURL
              if (u) {
                that.setData({
                  voicePlayUrl: u,
                  voiceDurationSec: tem.voice_duration_sec || 0
                })
              }
            }
          })
        }
      }
    })

    // 获取收藏情况
    db.collection('collect')
      .where({
        _openid: that.data.openid,
        topicId: that.data.id
      })
      .get({
        success: function(res) {
          if (res.data.length > 0) {
            that.refreshLikeIcon(true)
          } else {
            that.refreshLikeIcon(false)
          }
        },
        fail: console.error
      })

    // 获取回复列表
    that.getReplay()
    */
  },

  onShow: function() {
  },

  loadUserProfile() {
    this.setData({
      user: {
        nickName: wx.getStorageSync('userNickname') || '',
        avatarUrl: wx.getStorageSync('userAvatarUrl') || ''
      }
    })
    userProfile.syncFromLocal()
  },

  ensureOpenid() {
    if (app.globalData.openid) {
      this.setData({ currentOpenid: app.globalData.openid })
      return
    }
    wx.cloud.callFunction({
      name: 'login',
      success: (res) => {
        const openid = res.result?.openid || res.result?.openId || ''
        if (!openid) return
        app.globalData.openid = openid
        this.setData({ currentOpenid: openid })
        if (this.data.topic && this.data.topic._openid) {
          this.setData({ canManageTopic: this.data.topic._openid === openid })
        }
      }
    })
  },

  getReplay: function() {
    console.log("id:" + that.data.id)
    // 获取回复列表
    db.collection('replay')
      .where({
        r_id: that.data.id
      })
      .get({
        success: function(res) {
          const replays = (res.data || []).map((item) => ({
            ...item,
            displayTime: formatReplayTime(item.date),
            canDelete: !!that.data.currentOpenid && (
              item.commentOpenid === that.data.currentOpenid ||
              that.data.topic._openid === that.data.currentOpenid
            )
          }))
          that.setData({
            replays
          })
        },
        fail: console.error
      })
  },
  /**
   * 刷新点赞icon
   */
  refreshLikeIcon(isLike) {
    that.data.isLike = isLike
    that.setData({
      isLike: isLike,
    })
  },
  // 预览图片
  previewImg: function(e) {
    //获取当前图片的下标
    var index = e.currentTarget.dataset.index;

    wx.previewImage({
      //当前显示图片
      current: this.data.topic.images[index],
      //所有图片
      urls: this.data.topic.images
    })
  },
  /**
   * 喜欢点击
   */
  onLikeClick: function(event) {
    console.log(that.data.isLike);
    if (that.data.isLike) {
      // 需要判断是否存在
      that.removeFromCollectServer();
    } else {
      that.saveToCollectServer();
    }
  },
  /**
   * 添加到收藏集合中
   */
  saveToCollectServer: function(event) {
    db.collection('collect').add({
      data: {
        topicId: that.data.id,
        date: new Date(),
        topicSnapshot: {
          content: that.data.topic.content || '',
          images: that.data.topic.images || [],
          user: that.data.topic.user || {},
          displayDate: that.data.topic.date || '',
          voice_file_id: that.data.topic.voice_file_id || '',
          voice_duration_sec: that.data.topic.voice_duration_sec || 0
        }
      },
      success: function() {
        that.refreshLikeIcon(true)
      }
    })
  },
  /**
   * 从收藏集合中移除
   */
  removeFromCollectServer: function(event) {
    db.collection('collect')
      .where({
        _openid: that.data.openid,
        topicId: that.data.id
      })
      .get({
        success(res) {
          const target = (res.data || [])[0]
          if (!target || !target._id) {
            that.refreshLikeIcon(false)
            return
          }
          db.collection('collect').doc(target._id).remove({
            success() {
              that.refreshLikeIcon(false)
            }
          })
        },
        fail: console.error
      })
  },

  /**
   * 跳转回复页面
   */
  onReplayClick() {
    wx.navigateTo({
      url: "../reply/reply?id=" + that.data.id + "&openid=" + that.data.openid
    })
  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage: function() {

  },


  bindKeyInput(e) {
    that.data.content = e.detail.value;

  },

  onTopicAction() {
    wx.showActionSheet({
      itemList: ['编辑帖子', '删除帖子'],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.navigateTo({
            url: `../publish/publish?topicId=${this.data.id}`
          })
          return
        }
        this.confirmDeleteTopic()
      }
    })
  },

  confirmDeleteTopic() {
    wx.showModal({
      title: '删除帖子',
      content: '删除后将同步移除这条帖子下的评论，且无法恢复。',
      success: (res) => {
        if (!res.confirm) return
        this.deleteTopic()
      }
    })
  },

  deleteTopic() {
    wx.cloud.callFunction({
      name: 'delete_topic',
      data: { topicId: this.data.id },
      success: (res) => {
        if (res.result?.code !== 200) {
          wx.showToast({ title: res.result?.message || '删除失败', icon: 'none' })
          return
        }
        wx.showToast({ title: '已删除', icon: 'success' })
        setTimeout(() => {
          wx.navigateBack({ delta: 1 })
        }, 1200)
      },
      fail: (err) => {
        wx.showToast({ title: err?.result?.message || '删除失败', icon: 'none' })
      }
    })
  },

  onDeleteReplay(e) {
    const replayId = e.currentTarget.dataset.id
    if (!replayId) return
    wx.showModal({
      title: '删除评论',
      content: '删除后无法恢复，确认继续吗？',
      success: (res) => {
        if (!res.confirm) return
        this.deleteReplay(replayId)
      }
    })
  },

  deleteReplay(replayId) {
    wx.cloud.callFunction({
      name: 'delete_replay',
      data: { replayId },
      success: (res) => {
        if (res.result?.code !== 200) {
          wx.showToast({ title: res.result?.message || '删除失败', icon: 'none' })
          return
        }
        wx.showToast({ title: '评论已删除', icon: 'success' })
        this.getReplay()
      },
      fail: (err) => {
        wx.showToast({ title: err?.result?.message || '删除失败', icon: 'none' })
      }
    })
  },

  saveReplay: function() {

    db.collection('replay').add({
      // data 字段表示需新增的 JSON 数据
      data: {
        content: that.data.content,
        date: new Date(),
        r_id: that.data.id,
        u_id: that.data.openid,
        postOwnerOpenid: that.data.topic._openid || that.data.openid,
        commentOpenid: that.data.currentOpenid || app.globalData.openid || '',
        user: that.data.user
      },
      success: function(res) {
        wx.showToast({
          title: '回复成功！',
        })
        that.setData({
          content: ""
        })
        that.onLoad()
        that.onShow()
      },
      fail: console.error
    })
  },

  playVoice: function() {
    if (!this.data.voicePlayUrl) return
    if (!this._audio) {
      this._audio = wx.createInnerAudioContext()
      this._audio.onEnded(() => {
        wx.showToast({ title: '播放结束', icon: 'none' })
      })
    }
    this._audio.stop()
    this._audio.src = this.data.voicePlayUrl
    this._audio.play()
  },

  onUnload: function() {
    if (this._audio) {
      this._audio.stop()
      this._audio.destroy()
      this._audio = null
    }
  }
})
