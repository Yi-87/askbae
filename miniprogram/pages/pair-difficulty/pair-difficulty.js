// pages/pair-difficulty/pair-difficulty.js
const api = require('../../utils/api');
const sync = require('../../utils/sync');

const DIFFICULTIES = [
  { value: 'all', label: '全部', desc: 'L0~L3 各种难度都可能出现' },
  { value: 'L0', label: '轻松', desc: '日常、轻松的话题' },
  { value: 'L1', label: '中等', desc: '需要一些思考' },
  { value: 'L2', label: '深刻', desc: '价值观、情感深度交流' },
  { value: 'L3', label: '敏感', desc: '亲密关系、金钱观等' }
];

Page({
  data: {
    difficulty: 'all',
    difficulties: DIFFICULTIES,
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
      if (event.type === 'partner_difficulty_selected' || event.type === 'both_difficulty_selected') {
        this.refresh();
      }
    });
  },
  async refresh() {
    try {
      const info = sync.getLatest() || await api.coupleInfo();
      if (info && info.paired) {
        this.setData({
          partnerReady: info.difficulty_partner_selected === true,
          myReady: info.difficulty_my_selected === true,
          bothReady: info.difficulty_both_selected === true,
          difficulty: info.difficulty || 'all',
          loading: false
        });
        if (info.difficulty_both_selected) {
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
  onRetry() {
    this.setData({ loading: true, loadError: false, errorMsg: '' });
    this.refresh();
  },
  onBackToProfile() {
    wx.switchTab({ url: '/pages/profile/profile' });
  },
  onDifficultySelect(e) {
    if (this.data.myReady) return;
    this.setData({ difficulty: e.currentTarget.dataset.value });
  },
  async onConfirm() {
    if (this.data.myReady) {
      this.gotoNext();
      return;
    }
    try {
      wx.showLoading({ title: '保存中...' });
      const res = await api.updateSettings({ difficulty: this.data.difficulty });
      wx.hideLoading();
      this.setData({
        myReady: true,
        bothReady: res.both_selected === true
      });
      if (res.both_selected) {
        wx.showToast({ title: '双方已就位', icon: 'success' });
        setTimeout(() => this.gotoNext(), 1000);
      } else {
        wx.showToast({ title: '已记录，等待 TA', icon: 'none' });
      }
      sync.refresh();
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: e.message || '保存失败', icon: 'none' });
    }
  },
  gotoNext() {
    wx.switchTab({ url: '/pages/index/index' });
  },
  onSkip() {
    wx.switchTab({ url: '/pages/index/index' });
  }
});
