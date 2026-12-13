// app.js
const userProfile = require('./utils/userProfile')
const { CLOUD_ENV } = require('./config/env')

App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: CLOUD_ENV,
        traceUser: true,
      })
    }

    this.globalData = {
      cloudEnv: CLOUD_ENV,
    }

    // 延迟执行，等待云开发初始化完成
    setTimeout(() => {
      userProfile.syncFromLocal()
    }, 500)
  },
})
