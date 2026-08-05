const api = require('../../utils/api');

Page({
  data: {
    step: 1,
    stage: 'love',
    l3Enabled: false
  },
  onNext() {
    this.setData({ step: this.data.step + 1 });
  },
  onStageSelect(e) {
    this.setData({ stage: e.currentTarget.dataset.stage });
  },
  onL3Select(e) {
    this.setData({ l3Enabled: e.currentTarget.dataset.value === 'true' });
  },
  onComplete() {
    // 尝试保存阶段和 L3 设置，无论成功与否都跳转
    const savePromise = api.coupleInfo().then(info => {
      if (info.paired) {
        return Promise.all([
          api.updateStage(this.data.stage).catch(() => {}),
          api.updateSettings({ l3_enabled: this.data.l3Enabled }).catch(() => {})
        ]);
      }
      // 未配对：保存失败也正常，跳配对页
      return Promise.resolve();
    }).catch(() => {});

    savePromise.then(() => {
      return api.coupleInfo().catch(() => ({ paired: false }));
    }).then(info => {
      if (info.paired) {
        wx.switchTab({ url: '/pages/index/index' });
      } else {
        wx.redirectTo({ url: '/pages/pair/pair' });
      }
    });
  },
  onSkip() {
    api.coupleInfo().then(info => {
      if (info.paired) {
        wx.switchTab({ url: '/pages/index/index' });
      } else {
        wx.redirectTo({ url: '/pages/pair/pair' });
      }
    }).catch(() => {
      wx.redirectTo({ url: '/pages/pair/pair' });
    });
  }
});
