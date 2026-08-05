// tests/notice.test.js
// notice 模块的单元测试

global.wx = {
  showToast: jest.fn(),
  showModal: jest.fn(),
  getStorageSync: () => ({}),
  setStorageSync: () => {}
};

const notice = require('../miniprogram/utils/notice');

beforeEach(() => {
  jest.clearAllMocks();
});

test('notice: showToast delegates to wx', () => {
  notice.showToast('测试');
  expect(wx.showToast).toHaveBeenCalledWith({
    title: '测试',
    icon: 'none',
    duration: 2000
  });
});

test('notice: showModal returns true on confirm', () => {
  wx.showModal.mockImplementation(({ success }) => {
    success({ confirm: true });
  });
  return notice.showModal({ title: 't', content: 'c' }).then(result => {
    expect(result).toBe(true);
  });
});

test('notice: showModal returns false on cancel', () => {
  wx.showModal.mockImplementation(({ success }) => {
    success({ confirm: false });
  });
  return notice.showModal({ title: 't' }).then(result => {
    expect(result).toBe(false);
  });
});

test('notice: subscribeBanner receives current state on subscribe', () => {
  const cb = jest.fn();
  notice.subscribeBanner(cb);
  // 应至少被调用一次（推送初始状态）
  expect(cb).toHaveBeenCalled();
});

test('notice: subscribeBanner returns unsubscribe function', () => {
  const cb = jest.fn();
  const unsub = notice.subscribeBanner(cb);
  expect(typeof unsub).toBe('function');
});

test('notice: subscribeBadge returns unsubscribe function', () => {
  const cb = jest.fn();
  const unsub = notice.subscribeBadge(cb);
  expect(typeof unsub).toBe('function');
});

test('notice: NOTICE_TEXT contains key event types', () => {
  expect(notice.NOTICE_TEXT.partner_stage_selected).toBeDefined();
  expect(notice.NOTICE_TEXT.both_stage_selected).toBeDefined();
  expect(notice.NOTICE_TEXT.reconcile_requested).toBeDefined();
  expect(notice.NOTICE_TEXT.l3_changed).toBeDefined();
});
