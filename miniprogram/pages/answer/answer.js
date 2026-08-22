const api = require('../../utils/api');

const DIMENSION_MAP = {
  self: '自我',
  partner: '对方',
  daily: '日常',
  intimacy: '亲密',
  family: '家庭',
  money: '金钱',
  future: '未来'
};

Page({
  data: {
    content: '',
    submitting: false,
    status: 'loading',
    question: null,
    dimensionLabel: '',
    recordId: '',
    revealed: false,
    revealedData: null
  },
  onLoad(options) {
    this.setData({ recordId: options.recordId || '' });
    this.loadQuestion();
  },
  async loadQuestion() {
    try {
      const q = await api.todayQuestion();
      // 如果跳转时没带 recordId，用 API 返回的
      if (!this.data.recordId && q && q.record_id) {
        this.setData({ recordId: q.record_id });
      }
      this.setData({
        question: q,
        status: q.my_answer ? 'already_answered' : 'editing',
        content: q.my_answer || '',
        dimensionLabel: DIMENSION_MAP[q.dimension] || q.dimension || ''
      });
    } catch (e) {
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ status: 'error' });
    }
  },
  onInput(e) { this.setData({ content: e.detail.value }); },
  async onSubmit() {
    const { content } = this.data;
    if (!content.trim()) {
      wx.showToast({ title: '请输入答案', icon: 'none' });
      return;
    }
    this.setData({ submitting: true });
    try {
      const result = await api.submitAnswer(this.data.recordId, content);
      wx.showToast({ title: '提交成功', icon: 'success' });
      this.setData({ status: 'submitted' });
      // 启动轮询，等对方揭晓
      this.startPolling();
    } catch (e) {
      wx.showToast({ title: e.message, icon: 'none' });
      this.setData({ submitting: false });
    }
  },
  startPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
    }
    let count = 0;
    this.pollTimer = setInterval(async () => {
      count++;
      if (count > 60) {
        // 60 次 × 2 秒 = 2 分钟
        clearInterval(this.pollTimer);
        this.pollTimer = null;
        return;
      }
      try {
        const q = await api.todayQuestion();
        if (q && q.status === 'revealed') {
          clearInterval(this.pollTimer);
          this.pollTimer = null;
          const reveal = await api.revealAnswer(this.data.recordId);
          this.setData({
            status: 'revealed',
            revealed: true,
            revealedData: reveal
          });
          wx.showToast({ title: '对方已回答', icon: 'success' });
        }
      } catch (e) {
        // 忽略
      }
    }, 2000);
  },
  onGoBack() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/index/index' });
    }
  },
  // 离开页面时清理轮询定时器，避免内存/资源泄漏
  onUnload() {
    this.clearPolling();
  },
  onHide() {
    this.clearPolling();
  },
  clearPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
});
