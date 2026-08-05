// pages/profile/profile.js
const api = require('../../utils/api');
const sync = require('../../utils/sync');

const STAGE_NAME = {
  love: '恋爱版',
  pre_marriage: '婚前版',
  marriage: '维护版'
};

const DIFFICULTY_MAP = {
  all: '全部',
  L0: '轻松',
  L1: '中等',
  L2: '深刻',
  L3: '敏感'
};

Page({
  data: {
    stage: 'love',
    stageName: '恋爱版',
    l3Enabled: false,
    reminderEnabled: false,
    difficulty: 'all',
    difficultyLabel: '全部',
    showUnbind: false,
    unbindStep: 'choose',
    paired: false,
    coupleId: '',
    createdAt: '',
    createdDate: '',
    pastCount: 0,
    loading: true
  },
  onShow() {
    this.refreshData();
    this.subscribeSync();
  },
  onUnload() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  },
  subscribeSync() {
    if (this.unsubscribe) return;
    this.unsubscribe = sync.subscribe((event) => {
      // 阶段/难度/L3/提醒被对方改了就刷新
      if (event.type === 'init') return;
      if (event.type === 'stage_changed' ||
          event.type === 'difficulty_changed' ||
          event.type === 'l3_changed' ||
          event.type === 'reminder_changed' ||
          event.type === 'unpaired') {
        this.refreshData();
      }
    });
  },
  async refreshData() {
    try {
      const info = sync.getLatest() || await api.coupleInfo();
      const past = await api.pastCouples().catch(() => ({ list: [] }));
      const data = { loading: false };
      if (info && info.paired) {
        data.paired = true;
        data.coupleId = info.couple_id || '';
        data.createdAt = info.created_at || '';
        data.createdDate = info.created_at ? info.created_at.slice(0, 10) : '';
        data.stage = info.stage || 'love';
        data.stageName = STAGE_NAME[info.stage] || '恋爱版';
        if (info.difficulty !== undefined) {
          data.difficulty = info.difficulty;
          data.difficultyLabel = DIFFICULTY_MAP[info.difficulty] || '全部';
        }
        data.reminderEnabled = info.reminder_enabled || false;
        data.l3Enabled = info.l3_enabled || false;
      } else {
        data.paired = false;
      }
      if (past && past.list) {
        data.pastCount = past.list.length;
      }
      this.setData(data);
    } catch (e) {
      this.setData({ loading: false });
    }
  },
  onGoStageSetting() {
    wx.navigateTo({ url: '/pages/pair-stage/pair-stage' });
  },
  onGoDifficultySetting() {
    wx.navigateTo({ url: '/pages/pair-difficulty/pair-difficulty' });
  },
  onUnbind() {
    this.setData({ showUnbind: true, unbindStep: 'choose' });
  },
  onNegotiateUnbind() {
    api.unbind('negotiate').then(res => {
      if (res.unbound) {
        wx.showToast({ title: '已解除配对', icon: 'success' });
        wx.switchTab({ url: '/pages/index/index' });
      } else {
        // 通知对方
        wx.showToast({ title: '已通知对方', icon: 'none' });
        this.setData({ unbindStep: 'negotiate_waiting' });
        sync.refresh();
      }
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onForceUnbind() {
    this.setData({ unbindStep: 'force_confirm' });
  },
  onForceConfirm() {
    api.unbind('force').then(res => {
      if (res.unbound) {
        wx.showToast({ title: '已强制解除', icon: 'success' });
        sync.refresh();
        wx.switchTab({ url: '/pages/index/index' });
      }
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onCancelUnbind() {
    this.setData({ showUnbind: false, unbindStep: 'choose' });
  },
  onReminderToggle() {
    const newValue = !this.data.reminderEnabled;
    api.updateSettings({ reminder_enabled: newValue }).then(() => {
      this.setData({ reminderEnabled: newValue });
      wx.showToast({ title: newValue ? '已开启提醒' : '已关闭提醒', icon: 'success' });
      sync.refresh();
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onL3Toggle() {
    const newValue = !this.data.l3Enabled;
    if (newValue) {
      wx.showModal({
        title: '开启 L3 敏感问题',
        content: '开启后，每天的问题可能涉及更深层、敏感的话题（如亲密关系、金钱观等）。双方都需要确认"准备好了"才能看到题目。确定开启吗？',
        confirmText: '开启',
        confirmColor: '#c95f4a',
        success: (res) => {
          if (res.confirm) {
            this.doUpdateL3(true);
          }
        }
      });
    } else {
      this.doUpdateL3(false);
    }
  },
  doUpdateL3(value) {
    api.updateSettings({ l3_enabled: value }).then(() => {
      this.setData({ l3Enabled: value });
      wx.showToast({ title: value ? '已开启L3敏感问题' : '已关闭L3敏感问题', icon: 'success' });
      sync.refresh();
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onGoPast() {
    wx.switchTab({
      url: '/pages/history/history',
      success: () => {
        const pages = getCurrentPages();
        const current = pages[pages.length - 1];
        if (current && current.onTabPast) {
          current.onTabPast();
        }
      }
    });
  }
});
