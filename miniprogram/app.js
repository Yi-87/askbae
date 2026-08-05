const api = require('./utils/api');
const sync = require('./utils/sync');
const notice = require('./utils/notice');

App({
  globalData: {
    userInfo: null,
    coupleId: null,
    openid: null
  },
  onLaunch() {
    wx.cloud.init({ env: 'cloud1-d5gn9537i36303503' });
    this.ensureLogin();
    // 初始化通知中心
    notice.init();
  },
  onShow() {
    // 每次回到前台，立即拉一次最新数据
    if (sync.getLatest()) {
      sync.refresh();
    }
  },
  onHide() {
    // 后台时停止轮询，省电
    // sync.stop();
  },
  onError(e) {
    console.error('[app] onError:', e);
  },
  async ensureLogin() {
    try {
      const result = await api.login();
      this.globalData.openid = result.openid;
      this.globalData.coupleId = result.couple_id || null;
      // 登录成功后启动 sync
      sync.start();
    } catch (e) {
      console.error('login failed', e);
    }
  }
});
