// pages/share/share.js
// 处理分享链接：协商解除响应 / 和好确认响应
const api = require('../../utils/api');
const { extractErrorMessage } = api;

Page({
  data: {
    shareType: '',
    room_id: '',
    requester: '',
    requesterName: 'TA',
    loading: true,
    errorMsg: '',
    result: ''
  },
  onLoad(options) {
    const { share_type, room_id, requester, requester_name } = options;
    this.setData({
      shareType: share_type || '',
      room_id: room_id || '',
      requester: requester || '',
      requesterName: decodeURIComponent(requester_name || 'TA')
    });

    if (share_type === 'negotiate_unbind') {
      // B收到A的协商解除请求（B仍配对中，可用couple-info）
      this.loadNegotiateInfo();
    } else if (share_type === 'reconcile_confirm') {
      // A收到B的和好确认请求（A已解除配对，需直接查房间）
      this.loadReconcileConfirmInfo(room_id);
    } else {
      this.setData({ loading: false, errorMsg: '无效的链接' });
    }
  },
  async loadNegotiateInfo() {
    try {
      const info = await api.coupleInfo();
      // B未配对时，跳转到配对页（保留分享上下文）
      if (!info || !info.paired) {
        wx.redirectTo({
          url: `/pages/pair/pair?from_share=negotiate_unbind&room_id=${this.data.room_id}&requester=${this.data.requester}&requester_name=${encodeURIComponent(this.data.requesterName)}`
        });
        return;
      }
      if (info.partner_nickname) {
        this.setData({ requesterName: info.partner_nickname, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (e) {
      // 未配对也会走到这里
      wx.redirectTo({
        url: `/pages/pair/pair?from_share=negotiate_unbind&room_id=${this.data.room_id}&requester=${this.data.requester}&requester_name=${encodeURIComponent(this.data.requesterName)}`
      });
    }
  },
  async loadReconcileConfirmInfo(roomId) {
    try {
      if (!roomId) {
        this.setData({ loading: false, errorMsg: '缺少房间信息' });
        return;
      }
      const res = await wx.cloud.callFunction({
        name: 'share-getRoomInfo',
        data: { room_id: roomId, requester_openid: this.data.requester }
      });
      const roomInfo = res.result;
      if (roomInfo && roomInfo.requester_name) {
        this.setData({ requesterName: roomInfo.requester_name, loading: false });
      } else {
        this.setData({ loading: false });
      }
    } catch (e) {
      this.setData({ loading: false, errorMsg: extractErrorMessage(e) || '加载失败' });
    }
  },
  // 协商解除：同意
  onAgreeUnbind() {
    wx.showLoading({ title: '处理中...' });
    api.respondUnbind({ room_id: this.data.room_id, response: 'agree' }).then(res => {
      wx.hideLoading();
      this.setData({ result: res.unbound ? 'unbound' : 'already_unbound' });
    }).catch(e => {
      wx.hideLoading();
      this.setData({ errorMsg: extractErrorMessage(e) });
    });
  },
  // 协商解除：不同意（想和好）
  onDisagreeUnbind() {
    wx.showLoading({ title: '处理中...' });
    api.respondUnbind({ room_id: this.data.room_id, response: 'disagree' }).then(res => {
      wx.hideLoading();
      this.setData({ result: 'disagreed' });
    }).catch(e => {
      wx.hideLoading();
      this.setData({ errorMsg: extractErrorMessage(e) });
    });
  },
  // 和好确认：同意恢复配对
  onAgreeReconcile() {
    wx.showLoading({ title: '处理中...' });
    api.respondReconcile({ requester: this.data.requester, response: 'agree' }).then(res => {
      wx.hideLoading();
      this.setData({ result: res.reconciled ? 'reconciled' : 'already_reconciled' });
    }).catch(e => {
      wx.hideLoading();
      this.setData({ errorMsg: extractErrorMessage(e) });
    });
  },
  // 和好确认：不同意，保持解除
  onDisagreeReconcile() {
    wx.showLoading({ title: '处理中...' });
    api.respondReconcile({ requester: this.data.requester, response: 'disagree' }).then(res => {
      wx.hideLoading();
      this.setData({ result: 'reconcile_rejected' });
    }).catch(e => {
      wx.hideLoading();
      this.setData({ errorMsg: extractErrorMessage(e) });
    });
  },
  onGoHome() {
    wx.switchTab({ url: '/pages/index/index' });
  },
  onShareAppMessage() {
    const { shareType, room_id, requester, requesterName } = this.data;
    const encodedName = encodeURIComponent(requesterName);
    if (shareType === 'negotiate_unbind') {
      return {
        title: `${requesterName} 想和你解除配对`,
        path: `/pages/share/share?share_type=negotiate_unbind&room_id=${room_id}&requester=${requester}&requester_name=${encodedName}`,
        imageUrl: '/images/share-card.jpg'
      };
    }
    if (shareType === 'reconcile_confirm') {
      return {
        title: `${requesterName} 想和你恢复配对`,
        path: `/pages/share/share?share_type=reconcile_confirm&room_id=${room_id}&requester=${requester}&requester_name=${encodedName}`,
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
