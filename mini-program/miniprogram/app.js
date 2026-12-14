App({
  onLaunch() {
    this.globalData = {
      userInfo: {
        nickName: wx.getStorageSync('userNickname') || '',
        avatarUrl: wx.getStorageSync('userAvatarUrl') || ''
      }
    }
  }
})
