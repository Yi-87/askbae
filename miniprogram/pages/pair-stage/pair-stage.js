// pages/pair-stage/pair-stage.js
const api = require('../../utils/api');
const sync = require('../../utils/sync');

const STAGES = [
  {
    value: 'love',
    name: '恋爱版',
    desc: '适合正在恋爱中的情侣，日常相处、价值观探索等 30 个问题',
    icon: '💑'
  },
  {
    value: 'pre_marriage',
    name: '婚前版',
    desc: '适合准备步入婚姻的情侣，家庭、财务、未来规划等 46 个问题',
    icon: '💍'
  },
  {
    value: 'marriage',
    name: '维护版',
    desc: '适合已婚伴侣，亲密维护、关系经营等 24 个问题',
    icon: '🏠'
  }
];

Page({
  data: {
    stage: 'love',
    stages: STAGES,
    partnerReady: false,
    myReady: false,
    bothReady: false,
    loading: true,
    loadError: false,
    errorMsg: ''
  },
  onShow() {
    this.refresh();
    this.subscribeSync();
  },
  onUnload() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  },
  subscribeSync() {
    sync.start();
    if (this.unsubscribe) return;
    this.unsubscribe = sync.subscribe((event) => {
      if (event.type === 'partner_stage_selected' || event.type === 'both_stage_selected') {
        // 对方选了或双方都选了，刷新
        this.refresh();
      }
    });
  },
  async refresh() {
    try {
      const info = sync.getLatest() || await api.coupleInfo();
      if (info && info.paired) {
        this.setData({
          partnerReady: info.stage_partner_selected === true,
          myReady: info.stage_my_selected === true,
          bothReady: info.stage_both_selected === true,
          stage: info.stage || 'love',
          loading: false
        });
        // 双方都选了，自动跳到下一步
        if (info.stage_both_selected) {
          setTimeout(() => this.gotoNext(), 1000);
        }
      } else {
        // 未配对或数据异常
        this.setData({ loading: false, loadError: true });
      }
    } catch (e) {
      console.error('refresh error:', e);
      this.setData({ loading: false, loadError: true, errorMsg: e.message || '加载失败' });
    }
  },
  onStageSelect(e) {
    if (this.data.myReady) return;
    this.setData({ stage: e.currentTarget.dataset.stage });
  },
  async onConfirm() {
    if (this.data.myReady) {
      this.gotoNext();
      return;
    }
    try {
      wx.showLoading({ title: '保存中...' });
      const res = await api.updateStage(this.data.stage);
      wx.hideLoading();
      this.setData({
        myReady: true,
        bothReady: res.both_selected === true,
        stage: res.stage
      });
      if (res.both_selected) {
        wx.showToast({ title: '双方已就位', icon: 'success' });
        setTimeout(() => this.gotoNext(), 1000);
      } else {
        wx.showToast({ title: '已记录，等待 TA', icon: 'none' });
      }
      // 立即触发 sync refresh，让对方收到事件
      sync.refresh();
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: e.message || '保存失败', icon: 'none' });
    }
  },
  gotoNext() {
    wx.redirectTo({ url: '/pages/pair-difficulty/pair-difficulty' });
  },
  onSkip() {
    wx.redirectTo({ url: '/pages/pair-difficulty/pair-difficulty' });
  },
  onRetry() {
    this.setData({ loading: true, loadError: false, errorMsg: '' });
    this.refresh();
  },
  onBackToPair() {
    wx.redirectTo({ url: '/pages/pair/pair' });
  }
});
