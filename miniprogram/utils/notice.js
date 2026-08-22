// utils/notice.js
// 通知中心
// 提供顶部横幅、Toast、Modal 三种通知方式
// 与 sync.js 配合使用

const sync = require('./sync');

// 通知文案映射
const NOTICE_TEXT = {
  partner_stage_selected: { title: 'TA 已选好阶段', toast: 'TA 选好了关系阶段' },
  both_stage_selected: { title: '双方已就位', toast: '关系阶段已生效' },
  partner_difficulty_selected: { title: 'TA 已选好难度', toast: 'TA 选好了问题难度' },
  both_difficulty_selected: { title: '双方已就位', toast: '难度已生效' },
  stage_changed: { title: '关系阶段已更新', toast: 'TA 改了关系阶段' },
  difficulty_changed: { title: '难度已更新', toast: 'TA 改了问题难度' },
  l3_changed: { title: 'L3 状态已更新', toast: 'TA 改了 L3 开关' },
  reconcile_requested: { title: '对方想要和好', toast: 'TA 想要和好，点"我的"查看' },
  unbind_negotiating: { title: '对方想解除配对', toast: 'TA 发起了协商解除，点"我的"查看' },
  paired: { title: '配对成功', toast: '你们已成为情侣' },
  unpaired: { title: '已解除配对', toast: '你们已解除配对' }
};

// 横幅状态
let bannerVisible = false;
let bannerText = '';
let bannerTimer = null;

const bannerListeners = new Set();
const badgeListeners = new Set();

/**
 * 初始化通知中心（在 app.js onLaunch 中调用）
 */
function init() {
  // 订阅 sync 通知
  sync.subscribeNotice((change, unread) => {
    if (change) {
      const text = NOTICE_TEXT[change.type];
      if (text) {
        showToast(text.toast);
        showBanner(text.title);
      }
    }
    // 广播未读数
    badgeListeners.forEach(cb => {
      try {
        cb(unread);
      } catch (e) {}
    });
  });
}

/**
 * 显示 Toast
 */
function showToast(message, icon = 'none', duration = 2000) {
  wx.showToast({ title: message, icon, duration });
}

/**
 * 显示 Modal
 */
function showModal(options) {
  return new Promise((resolve) => {
    wx.showModal({
      title: options.title || '提示',
      content: options.content || '',
      confirmText: options.confirmText || '确定',
      cancelText: options.cancelText || '取消',
      confirmColor: options.confirmColor || '#c95f4a',
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false)
    });
  });
}

/**
 * 显示顶部横幅（3 秒自动消失）
 */
function showBanner(text, duration = 3000) {
  bannerText = text;
  bannerVisible = true;

  // 通知所有横幅监听器
  bannerListeners.forEach(cb => {
    try {
      cb({ visible: true, text });
    } catch (e) {}
  });

  if (bannerTimer) {
    clearTimeout(bannerTimer);
  }
  bannerTimer = setTimeout(() => {
    bannerVisible = false;
    bannerListeners.forEach(cb => {
      try {
        cb({ visible: false, text: '' });
      } catch (e) {}
    });
  }, duration);
}

/**
 * 订阅横幅显示
 */
function subscribeBanner(callback) {
  bannerListeners.add(callback);
  // 立即推送当前状态
  try {
    callback({ visible: bannerVisible, text: bannerText });
  } catch (e) {}
  return () => bannerListeners.delete(callback);
}

/**
 * 订阅未读徽章
 */
function subscribeBadge(callback) {
  badgeListeners.add(callback);
  return () => badgeListeners.delete(callback);
}

/**
 * 手动清零未读
 */
function clearUnread() {
  sync.clearUnread();
}

module.exports = {
  init,
  showToast,
  showModal,
  showBanner,
  subscribeBanner,
  subscribeBadge,
  clearUnread,
  NOTICE_TEXT
};
