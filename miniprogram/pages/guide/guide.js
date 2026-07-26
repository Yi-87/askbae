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
    // 保存阶段和 L3 设置
    Promise.all([
      api.updateStage(this.data.stage),
      api.updateSettings({ l3_enabled: this.data.l3Enabled })
    ]).then(() => {
      wx.switchTab({ url: '/pages/index/index' });
    }).catch(() => {
      // 即使保存失败也进入首页，用户可在 profile 页修改
      wx.switchTab({ url: '/pages/index/index' });
    });
  },
  onSkip() {
    wx.switchTab({ url: '/pages/index/index' });
  }
});
