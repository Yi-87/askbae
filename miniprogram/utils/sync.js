// utils/sync.js
// 全局轮询管理器
// 单一 timer，每 5 秒调一次 couple-info，对比变化后广播事件

const api = require('./api');

const POLL_INTERVAL = 5000; // 5 秒

// 订阅者：每个订阅者是一个 callback
const subscribers = new Set();
// 通知监听器：每个监听器是一个 callback
const noticeListeners = new Set();

let timer = null;
let lastData = null;
let isPolling = false;
let unreadCount = 0;
let started = false;
let consecutiveErrors = 0;

/**
 * 简单的 JSON 哈希对比
 */
function hashData(data) {
  if (!data) return '';
  return JSON.stringify(data);
}

/**
 * 对比新旧数据，提取变化的事件
 */
function detectChanges(prev, next) {
  if (!prev) return [];
  const changes = [];

  // 配对状态变化
  if (prev.paired !== next.paired) {
    changes.push({
      type: next.paired ? 'paired' : 'unpaired',
      data: next
    });
  }

  // 阶段选择联动
  if (prev.stage_partner_selected !== next.stage_partner_selected && next.stage_partner_selected) {
    changes.push({ type: 'partner_stage_selected', data: next });
  }
  if (!prev.stage_both_selected && next.stage_both_selected) {
    changes.push({ type: 'both_stage_selected', data: next });
  }

  // 难度选择联动
  if (prev.difficulty_partner_selected !== next.difficulty_partner_selected && next.difficulty_partner_selected) {
    changes.push({ type: 'partner_difficulty_selected', data: next });
  }
  if (!prev.difficulty_both_selected && next.difficulty_both_selected) {
    changes.push({ type: 'both_difficulty_selected', data: next });
  }

  // 阶段变化（任一方更新）
  if (prev.stage !== next.stage) {
    changes.push({ type: 'stage_changed', data: next });
  }

  // 难度变化
  if (prev.difficulty !== next.difficulty) {
    changes.push({ type: 'difficulty_changed', data: next });
  }

  // L3 状态变化
  if (prev.l3_enabled !== next.l3_enabled) {
    changes.push({ type: 'l3_changed', data: next });
  }

  // 提醒变化
  if (prev.reminder_enabled !== next.reminder_enabled) {
    changes.push({ type: 'reminder_changed', data: next });
  }

  // 和好请求
  if (!prev.pending_reconcile && next.pending_reconcile) {
    changes.push({ type: 'reconcile_requested', data: next });
  }
  if (prev.pending_reconcile && !next.pending_reconcile) {
    changes.push({ type: 'reconcile_resolved', data: next });
  }

  // 协商解除：对方发起了协商解除
  if (!prev.unbind_negotiating && next.unbind_negotiating) {
    changes.push({ type: 'unbind_negotiating', data: next });
  }
  if (prev.unbind_negotiating && !next.unbind_negotiating) {
    changes.push({ type: 'unbind_negotiating_resolved', data: next });
  }

  return changes;
}

/**
 * 拉取一次 couple-info
 */
async function pollOnce() {
  if (isPolling) return null;
  isPolling = true;
  try {
    const data = await api.coupleInfo();
    consecutiveErrors = 0;
    return data;
  } catch (e) {
    consecutiveErrors++;
    // 连续错误超过 5 次（25 秒）静默停掉
    if (consecutiveErrors > 5) {
      console.warn('[sync] too many errors, stopping');
      stop();
    }
    return null;
  } finally {
    isPolling = false;
  }
}

/**
 * 启动轮询
 */
function start() {
  if (started) return;
  started = true;

  // 立即拉一次
  pollOnce().then(data => {
    if (data) {
      lastData = data;
      // 通知所有订阅者
      broadcast({ type: 'init', data });
    }
  });

  // 定时拉取
  timer = setInterval(async () => {
    const data = await pollOnce();
    if (!data) return;

    if (!lastData) {
      lastData = data;
      broadcast({ type: 'init', data });
      return;
    }

    // 对比哈希，无变化不广播
    if (hashData(data) === hashData(lastData)) {
      return;
    }

    // 提取变化事件
    const changes = detectChanges(lastData, data);
    lastData = data;

    // 广播变化
    changes.forEach(change => {
      broadcast(change);
      // 重要事件触发通知
      if (isNoticeableEvent(change.type)) {
        triggerNotice(change);
      }
    });
  }, POLL_INTERVAL);
}

/**
 * 停止轮询
 */
function stop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  started = false;
}

/**
 * 是否需要弹通知的事件
 */
function isNoticeableEvent(type) {
  return [
    'partner_stage_selected',
    'both_stage_selected',
    'partner_difficulty_selected',
    'both_difficulty_selected',
    'stage_changed',
    'difficulty_changed',
    'l3_changed',
    'reconcile_requested',
    'paired',
    'unpaired',
    'unbind_negotiating'
  ].includes(type);
}

/**
 * 广播事件给所有订阅者
 */
function broadcast(event) {
  subscribers.forEach(cb => {
    try {
      cb(event);
    } catch (e) {
      console.error('[sync] subscriber error:', e);
    }
  });
}

/**
 * 触发通知
 */
function triggerNotice(change) {
  // 已读缓存（避免短时间内重复弹）
  const cacheKey = `notice_read_${change.type}_${hashData(change.data).slice(0, 32)}`;
  const wxApi = typeof wx !== 'undefined' ? wx : null;
  const noticeCache = wxApi && wxApi.getStorageSync ? (wxApi.getStorageSync('notice_cache') || {}) : {};
  if (noticeCache[cacheKey]) {
    return;
  }
  noticeCache[cacheKey] = Date.now();
  if (wxApi && wxApi.setStorageSync) {
    wxApi.setStorageSync('notice_cache', noticeCache);
  }

  // 增加未读计数
  unreadCount++;

  // 通知所有通知监听器
  noticeListeners.forEach(cb => {
    try {
      cb(change, unreadCount);
    } catch (e) {
      console.error('[sync] notice listener error:', e);
    }
  });
}

/**
 * 订阅 sync 事件
 */
function subscribe(callback) {
  subscribers.add(callback);
  // 立即推送当前最新数据
  if (lastData) {
    try {
      callback({ type: 'init', data: lastData });
    } catch (e) {
      console.error('[sync] subscribe init error:', e);
    }
  }
  // 返回取消订阅函数
  return () => subscribers.delete(callback);
}

/**
 * 订阅通知事件
 */
function subscribeNotice(callback) {
  noticeListeners.add(callback);
  // 立即推送当前未读数
  try {
    callback(null, unreadCount);
  } catch (e) {
    console.error('[sync] notice subscribe error:', e);
  }
  return () => noticeListeners.delete(callback);
}

/**
 * 手动清零未读数
 */
function clearUnread() {
  unreadCount = 0;
  // 同时通知所有监听器
  noticeListeners.forEach(cb => {
    try {
      cb(null, 0);
    } catch (e) {}
  });
}

/**
 * 获取当前最新数据
 */
function getLatest() {
  return lastData;
}

/**
 * 手动触发一次拉取
 */
async function refresh() {
  const data = await pollOnce();
  if (!data) return null;

  if (lastData && hashData(data) !== hashData(lastData)) {
    const changes = detectChanges(lastData, data);
    lastData = data;
    changes.forEach(change => {
      broadcast(change);
      if (isNoticeableEvent(change.type)) {
        triggerNotice(change);
      }
    });
  } else {
    lastData = data;
  }
  return data;
}

module.exports = {
  start,
  stop,
  subscribe,
  subscribeNotice,
  refresh,
  getLatest,
  clearUnread,
  POLL_INTERVAL,
  // 测试用
  __test_detectChanges: detectChanges,
  __test_setLatest: (data) => { lastData = data; }
};
