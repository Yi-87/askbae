const api = require('../../utils/api');
const config = require('../../utils/config');

Page({
  data: {
    role: 'none',
    inviteCode: '',
    myCode: '',
    expiresAt: '',
    errorMsg: '',
    autoJoining: false,
    fromShare: '',
    shareContext: '',
    testMode: config.TEST_MODE
  },
  onLoad(options) {
    // 从分享卡片进入（协商解除/和好确认），B未配对需要先配对
    if (options && options.from_share) {
      const shareType = options.from_share;
      const requesterName = decodeURIComponent(options.requester_name || 'TA');
      const shareContext = shareType === 'negotiate_unbind'
        ? `${requesterName} 想和你解除配对，请先完成配对`
        : `${requesterName} 想和你恢复配对，请先完成配对`;
      this.setData({
        fromShare: shareType,
        shareContext: shareContext,
        _shareRoomId: options.room_id || '',
        _shareRequester: options.requester || '',
        _shareRequesterName: options.requester_name || ''
      });
      return;
    }
    // 从分享卡片进入，自动填入邀请码并加入
    if (options && options.inviteCode) {
      this.setData({
        role: 'joiner',
        inviteCode: options.inviteCode,
        autoJoining: true
      });
      this.autoJoin(options.inviteCode);
    }
  },
  autoJoin(code) {
    api.join(code).then(() => {
      wx.showToast({ title: '配对成功！' });
      wx.redirectTo({ url: '/pages/pair-stage/pair-stage' });
    }).catch(e => {
      const msg = api.extractErrorMessage(e);
      this.setData({ errorMsg: msg, autoJoining: false });
      wx.showToast({ title: msg, icon: 'none' });
    });
  },
  onShareAppMessage() {
    // 仅 creator 状态可分享带邀请码的卡片
    if (this.data.role === 'creator' && this.data.myCode) {
      return {
        title: '💌 我想和你一起回答 100 个问题',
        path: `/pages/pair/pair?inviteCode=${this.data.myCode}`,
        imageUrl: '/images/share-card.jpg'
      };
    }
    return {
      title: '💌 每天一个问题，重新认识身边人',
      path: '/pages/index/index',
      imageUrl: '/images/share-card.jpg'
    };
  },
  onCreateInvite() {
    this.setData({ errorMsg: '' });
    api.createInvite().then(res => {
      this.setData({ role: 'creator', myCode: res.code, expiresAt: res.expires_at });
    }).catch(e => {
      this.setData({ errorMsg: api.extractErrorMessage(e) });
      wx.showToast({ title: api.extractErrorMessage(e), icon: 'none' });
    });
  },
  onJoinMode() { this.setData({ role: 'joiner', errorMsg: '' }); },
  onCodeInput(e) { this.setData({ inviteCode: e.detail.value }); },
  onJoin() {
    if (!this.data.inviteCode) {
      wx.showToast({ title: '请输入邀请码', icon: 'none' });
      return;
    }
    api.join(this.data.inviteCode).then(() => {
      wx.showToast({ title: '配对成功！' });
      // 如果是从分享链接来的，配对成功后跳转到分享页
      if (this.data.fromShare) {
        const { fromShare, _shareRoomId, _shareRequester, _shareRequesterName } = this.data;
        wx.redirectTo({
          url: `/pages/share/share?share_type=${fromShare}&room_id=${_shareRoomId}&requester=${_shareRequester}&requester_name=${_shareRequesterName}`
        });
      } else {
        // 统一入场引导：与邀请卡片/测试配对一致，进入阶段选择 → 难度选择
        wx.redirectTo({ url: '/pages/pair-stage/pair-stage' });
      }
    }).catch(e => {
      const msg = api.extractErrorMessage(e);
      this.setData({ errorMsg: msg });
      wx.showToast({ title: msg, icon: 'none' });
    });
  },
  onCopy() {
    wx.setClipboardData({ data: this.data.myCode });
    wx.showToast({ title: '已复制', icon: 'none' });
  },
  onTestMockPair() {
    api.testMockPair().then(() => {
      wx.showToast({ title: '测试配对成功' });
      // 如果是从分享链接来的，配对成功后跳转到分享页
      if (this.data.fromShare) {
        const { fromShare, _shareRoomId, _shareRequester, _shareRequesterName } = this.data;
        wx.redirectTo({
          url: `/pages/share/share?share_type=${fromShare}&room_id=${_shareRoomId}&requester=${_shareRequester}&requester_name=${_shareRequesterName}`
        });
      } else {
        wx.redirectTo({ url: '/pages/pair-stage/pair-stage' });
      }
    }).catch(e => {
      this.setData({ errorMsg: api.extractErrorMessage(e) });
      wx.showToast({ title: api.extractErrorMessage(e), icon: 'none' });
    });
  }
});
