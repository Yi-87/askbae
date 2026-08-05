const api = require('../../utils/api');
const sync = require('../../utils/sync');

Page({
  data: {
    hasCouple: false,
    question: null,
    status: 'loading',
    readyOpenids: [],
    myReady: false,
    revealData: null,
    partnerReady: false,
    reconcileNotice: false
  },
  onShow() {
    this.loadToday();
    this.checkReconcile();
  },
  onUnload() {
    if (this.unsubscribeSync) {
      this.unsubscribeSync();
      this.unsubscribeSync = null;
    }
  },
  checkReconcile() {
    const info = sync.getLatest();
    if (info && info.pending_reconcile) {
      this.setData({ reconcileNotice: true });
    } else {
      this.setData({ reconcileNotice: false });
    }
  },
  onReconcileAccept() {
    api.reconcile('accept').then(res => {
      if (res.reconciled) {
        wx.showToast({ title: '已和好', icon: 'success' });
        this.setData({ reconcileNotice: false });
        this.loadToday();
      }
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onReconcileReject() {
    api.reconcile('reject').then(() => {
      this.setData({ reconcileNotice: false });
      wx.showToast({ title: '已关闭通知', icon: 'none' });
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  // 订阅 sync 事件
  subscribeSyncEvents() {
    if (this.unsubscribeSync) return;
    this.unsubscribeSync = sync.subscribe((event) => {
      if (event.type === 'init') return;
      // 对方解除配对
      if (event.type === 'unpaired') {
        this.setData({ hasCouple: false, status: 'no_couple' });
        wx.showToast({ title: '对方已解除配对', icon: 'none' });
        return;
      }
      // 对方选择 L3 准备
      if (event.type === 'partner_difficulty_selected' || event.type === 'l3_changed') {
        // 重新拉今日题目
        this.loadToday();
        return;
      }
    });
  },
  async loadToday() {
    try {
      const q = await api.todayQuestion();
      if (!q) {
        this.setData({ hasCouple: false, status: 'no_couple' });
        return;
      }
      // 订阅 sync 事件
      this.subscribeSyncEvents();
      if (q.status === 'revealed') {
        const reveal = await api.revealAnswer(q.record_id);
        this.setData({
          hasCouple: true,
          question: q,
          status: 'revealed',
          revealData: reveal,
          readyOpenids: q.ready_openids || [],
          myReady: q.my_ready || false
        });
      } else if (q.status === 'half_answered') {
        // 对方已答了！自动轮询检测
        this.setData({
          hasCouple: true,
          question: q,
          status: 'half_answered',
          readyOpenids: q.ready_openids || [],
          myReady: q.my_ready || false
        });
        // 启动 2 秒短轮询，等对方揭晓
        this.pollReveal(q.record_id);
      } else {
        this.setData({
          hasCouple: true,
          question: q,
          status: q.sensitivity === 'L3' && (q.ready_openids || []).length < 2 ? 'l3_locked' : 'pending',
          readyOpenids: q.ready_openids || [],
          myReady: q.my_ready || false
        });
      }
    } catch (e) {
      const errMsg = e.errMsg || e.message || '';
      if (errMsg.indexOf('not paired') !== -1) {
        this.setData({ hasCouple: false, status: 'no_couple' });
      } else {
        console.error('loadToday error:', e);
        this.setData({ status: 'error' });
      }
    }
  },
  // 短轮询等揭晓（最多 60 秒）
  pollReveal(recordId) {
    if (this.revealTimer) {
      clearInterval(this.revealTimer);
    }
    let count = 0;
    this.revealTimer = setInterval(async () => {
      count++;
      if (count > 30) {
        clearInterval(this.revealTimer);
        this.revealTimer = null;
        return;
      }
      try {
        const q = await api.todayQuestion();
        if (q && q.status === 'revealed') {
          clearInterval(this.revealTimer);
          this.revealTimer = null;
          const reveal = await api.revealAnswer(recordId);
          this.setData({
            status: 'revealed',
            revealData: reveal
          });
          wx.showToast({ title: '对方已回答', icon: 'success' });
        }
      } catch (e) {
        // 忽略
      }
    }, 2000);
  },
  onHide() {
    if (this.revealTimer) {
      clearInterval(this.revealTimer);
      this.revealTimer = null;
    }
  },
  onRetry() {
    this.setData({ status: 'loading' });
    this.loadToday();
  },
  onStartAnswer() {
    const recordId = this.data.question && this.data.question.record_id;
    if (!recordId) {
      wx.showToast({ title: '题目加载失败，请重试', icon: 'none' });
      this.loadToday();
      return;
    }
    wx.navigateTo({ url: `/pages/answer/answer?recordId=${recordId}` });
  },
  onSwap() {
    api.swapQuestion().then(q => {
      wx.showToast({ title: '已换题', icon: 'success' });
      this.setData({
        question: q,
        status: q.sensitivity === 'L3' ? 'l3_locked' : 'pending',
        readyOpenids: q.ready_openids || [],
        myReady: false
      });
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onL3Ready() {
    api.l3Ready(this.data.question.record_id).then(res => {
      if (res.both_ready) {
        wx.showToast({ title: '双方已确认，题目已解锁', icon: 'success' });
        this.setData({
          status: 'pending',
          question: { ...this.data.question, text: res.text },
          readyOpenids: res.ready_openids,
          myReady: true
        });
      } else {
        wx.showToast({ title: '已确认，等待对方', icon: 'none' });
        this.setData({ readyOpenids: res.ready_openids, myReady: true });
      }
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onTestPartnerAnswer() {
    api.testPartnerAnswer().then(async res => {
      wx.showToast({ title: '对方已回答', icon: 'success' });
      if (res.status === 'revealed') {
        const reveal = await api.revealAnswer(this.data.question.record_id);
        this.setData({ status: 'revealed', revealData: reveal });
      } else {
        this.setData({ status: res.status });
      }
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onGoPair() {
    wx.navigateTo({ url: '/pages/pair/pair' });
  },
  onGoHistory() {
    wx.switchTab({ url: '/pages/history/history' });
  },
  onGoProfile() {
    wx.switchTab({ url: '/pages/profile/profile' });
  }
});
