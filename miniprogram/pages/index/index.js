const api = require('../../utils/api');
const sync = require('../../utils/sync');
const config = require('../../utils/config');

Page({
  data: {
    hasCouple: false,
    testMode: config.TEST_MODE,
    question: null,
    status: 'loading',
    readyOpenids: [],
    myReady: false,
    revealData: null,
    partnerReady: false,
    reconcileNotice: false,
    shareLink: '',
    unbindNotice: false,
    unbindNoticeType: '',
    reconcileRequestNotice: false,
    reconcileRequestFrom: ''
  },
  onShow() {
    this.loadToday().then(() => this.checkNotifications());
  },
  onUnload() {
    if (this.unsubscribeSync) {
      this.unsubscribeSync();
      this.unsubscribeSync = null;
    }
  },
  checkNotifications() {
    const info = sync.getLatest();
    if (info) {
      if (info.unbind_negotiating) {
        this.setData({ 
          unbindNotice: true, 
          unbindNoticeType: 'negotiate'
        });
        return;
      }
      if (info.pending_reconcile) {
        this.setData({ reconcileNotice: true });
        return;
      }
      if (info.pending_reconcile_request) {
        this.setData({ reconcileRequestNotice: true });
        return;
      }
      // 恢复 pending_share_link（B接受和好后重进小程序）
      if (info.pending_share_link) {
        this.setData({ shareLink: info.pending_share_link });
        return;
      }
    }
    api.coupleInfo().then(res => {
      if (res && res.unbind_negotiating) {
        this.setData({ unbindNotice: true, unbindNoticeType: 'negotiate' });
      } else if (res && res.pending_reconcile) {
        this.setData({ reconcileNotice: true });
      } else if (res && res.pending_reconcile_request) {
        this.setData({ reconcileRequestNotice: true });
      } else if (res && res.pending_share_link) {
        // 恢复 pending_share_link（B接受和好后重进小程序）
        this.setData({ shareLink: res.pending_share_link });
      } else {
        this.setData({ unbindNotice: false, reconcileNotice: false, reconcileRequestNotice: false, shareLink: '' });
      }
    }).catch(() => {
      this.setData({ unbindNotice: false, reconcileNotice: false, reconcileRequestNotice: false, shareLink: '' });
    });
  },
  // 协商解除：同意
  onAgreeUnbind() {
    wx.showLoading({ title: '处理中...' });
    api.coupleInfo().then(info => {
      if (info && info.couple_id) {
        return api.respondUnbind({ room_id: info.couple_id, response: 'agree' });
      }
      throw new Error('配对关系不存在');
    }).then(res => {
      wx.hideLoading();
      if (res.unbound) {
        wx.showToast({ title: '已解除配对', icon: 'success' });
        this.setData({ unbindNotice: false });
        this.loadToday();
      }
    }).catch(e => {
      wx.hideLoading();
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  // 协商解除：不同意（想和好）
  onDisagreeUnbind() {
    wx.showLoading({ title: '处理中...' });
    api.coupleInfo().then(info => {
      if (info && info.couple_id) {
        return api.respondUnbind({ room_id: info.couple_id, response: 'disagree' });
      }
      throw new Error('配对关系不存在');
    }).then(res => {
      wx.hideLoading();
      if (!res.unbound) {
        wx.showToast({ title: '已发送和好意愿', icon: 'success' });
        this.setData({ unbindNotice: false });
      }
    }).catch(e => {
      wx.hideLoading();
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onReconcileAccept() {
    // 强制解除后 sync 缓存的 couple_id 为空，需从 pending_reconcile 获取
    const info = sync.getLatest();
    const pending = info && info.pending_reconcile;
    const coupleId = (pending && pending.couple_id) || (info && info.couple_id) || '';
    if (!coupleId) {
      wx.showToast({ title: '数据异常', icon: 'none' });
      return;
    }
    api.reconcile('accept').then(res => {
      if (res.share_link) {
        this.setData({ 
          reconcileNotice: false,
          shareLink: res.share_link
        });
        wx.showToast({ title: '已发送和好请求', icon: 'success' });
      } else if (res.reconciled) {
        wx.showToast({ title: '已和好', icon: 'success' });
        this.setData({ reconcileNotice: false });
        this.loadToday();
      }
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onNextChapter() {
    api.reconcile('reject').then(() => {
      this.setData({ reconcileNotice: false });
      wx.showToast({ title: '已开启下一段', icon: 'success' });
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  onCloseShareLink() {
    this.setData({ shareLink: '' });
  },
  // A 收到 B 的和好请求：同意恢复配对
  onAgreeReconcileRequest() {
    const info = sync.getLatest();
    const req = info && info.pending_reconcile_request;
    if (!req || !req.from) {
      wx.showToast({ title: '数据异常', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '处理中...' });
    api.respondReconcile({ requester: req.from, response: 'agree' }).then(res => {
      wx.hideLoading();
      if (res.reconciled) {
        wx.showToast({ title: '已恢复配对', icon: 'success' });
        this.setData({ reconcileRequestNotice: false });
        this.loadToday();
      }
    }).catch(e => {
      wx.hideLoading();
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  // A 收到 B 的和好请求：拒绝，保持解除
  onRejectReconcileRequest() {
    const info = sync.getLatest();
    const req = info && info.pending_reconcile_request;
    if (!req || !req.from) {
      wx.showToast({ title: '数据异常', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '处理中...' });
    api.respondReconcile({ requester: req.from, response: 'disagree' }).then(res => {
      wx.hideLoading();
      this.setData({ reconcileRequestNotice: false });
      wx.showToast({ title: '已拒绝，保持解除', icon: 'success' });
    }).catch(e => {
      wx.hideLoading();
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },
  // 订阅 sync 事件
  subscribeSyncEvents() {
    sync.start();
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
        // 未配对时检查是否有待恢复的 shareLink
        const info = await api.coupleInfo();
        if (info && info.pending_share_link) {
          this.setData({ shareLink: info.pending_share_link, hasCouple: false, status: 'no_couple' });
        } else {
          this.setData({ hasCouple: false, status: 'no_couple' });
        }
        return;
      }
      // 订阅 sync 事件
      this.subscribeSyncEvents();
      if (q.status === 'empty') {
        // 题库用完了，今天休息一天
        this.setData({
          hasCouple: true,
          question: q,
          status: 'rest_day'
        });
      } else if (q.status === 'revealed') {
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
      if (errMsg.indexOf('你还没有配对') !== -1) {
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
  },
  onShareAppMessage() {
    const { reconcileNotice, unbindNotice, shareLink } = this.data;
    const openid = wx.getStorageSync('openid') || '';
    // 优先使用已有的分享链接（强制解除和好场景）
    if (shareLink) {
      return {
        title: '💕 我想和你恢复配对',
        path: shareLink,
        imageUrl: '/images/share-card.jpg'
      };
    }
    if (unbindNotice) {
      const info = sync.getLatest();
      const coupleId = (info && info.couple_id) || '';
      return {
        title: '💔 我想和你解除配对',
        path: `/pages/share/share?share_type=negotiate_unbind&room_id=${coupleId}&requester=${openid}`,
        imageUrl: '/images/share-card.jpg'
      };
    }
    return {
      title: '恋爱100问',
      path: '/pages/index/index',
      imageUrl: '/images/share-card.jpg'
    };
  }
});
