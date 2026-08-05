// tests/sync.test.js
// 单元测试 sync 的事件检测逻辑

// 模拟 wx 和 storage
global.wx = {
  getStorageSync: () => ({}),
  setStorageSync: () => {}
};

// 由于 sync.js 依赖 api.js，注入 mock api
const Module = require('module');
const originalResolve = Module._resolveFilename;
const originalRequire = Module.prototype.require;

const mockApi = {
  coupleInfo: jest.fn()
};
Module.prototype.require = function(name) {
  if (name.endsWith('api') || name === './api' || name === '../utils/api') {
    return mockApi;
  }
  return originalRequire.call(this, name);
};

const sync = require('../miniprogram/utils/sync');

beforeEach(() => {
  // 重置 sync 状态
  sync.stop();
  mockApi.coupleInfo.mockReset();
  jest.clearAllMocks();
});

test('sync: detect partner_stage_selected event', () => {
  const prev = {
    paired: true,
    stage_partner_selected: false,
    stage_both_selected: false,
    stage: 'love'
  };
  const next = {
    paired: true,
    stage_partner_selected: true,
    stage_both_selected: false,
    stage: 'love'
  };
  // 模拟 detectChanges 内部调用
  const changes = sync.__test_detectChanges
    ? sync.__test_detectChanges(prev, next)
    : detectChangesFromExports(prev, next);
  const types = changes.map(c => c.type);
  expect(types).toContain('partner_stage_selected');
});

test('sync: detect both_stage_selected triggers when both ready', () => {
  const prev = {
    paired: true,
    stage_partner_selected: false,
    stage_both_selected: false,
    stage: 'love'
  };
  const next = {
    paired: true,
    stage_partner_selected: true,
    stage_both_selected: true,
    stage: 'pre_marriage'
  };
  const changes = detectChangesFromExports(prev, next);
  const types = changes.map(c => c.type);
  expect(types).toContain('both_stage_selected');
  expect(types).toContain('partner_stage_selected');
  expect(types).toContain('stage_changed');
});

test('sync: no event when data unchanged', () => {
  const prev = {
    paired: true,
    stage: 'love',
    stage_partner_selected: false,
    stage_both_selected: false
  };
  const next = { ...prev };
  const changes = detectChangesFromExports(prev, next);
  expect(changes.length).toBe(0);
});

test('sync: detect l3_changed', () => {
  const prev = { l3_enabled: false };
  const next = { l3_enabled: true, paired: true };
  const changes = detectChangesFromExports(prev, next);
  expect(changes.map(c => c.type)).toContain('l3_changed');
});

test('sync: detect reconcile_requested', () => {
  const prev = { pending_reconcile: null, paired: true };
  const next = { pending_reconcile: { from: 'other' }, paired: true };
  const changes = detectChangesFromExports(prev, next);
  expect(changes.map(c => c.type)).toContain('reconcile_requested');
});

test('sync: detect unpaired', () => {
  const prev = { paired: true, stage: 'love' };
  const next = { paired: false };
  const changes = detectChangesFromExports(prev, next);
  expect(changes.map(c => c.type)).toContain('unpaired');
});

test('sync: subscribe receives init on subscribe when lastData exists', () => {
  // 注入 lastData
  sync.__test_setLatest({ paired: true, stage: 'love' });
  const cb = jest.fn();
  sync.subscribe(cb);
  expect(cb).toHaveBeenCalledWith({ type: 'init', data: { paired: true, stage: 'love' } });
});

test('sync: subscribe returns unsubscribe function', () => {
  const cb = jest.fn();
  const unsub = sync.subscribe(cb);
  expect(typeof unsub).toBe('function');
});

// 辅助函数：导出 detectChanges 用于测试
function detectChangesFromExports(prev, next) {
  // 用暴露的 helper
  if (sync.__test_detectChanges) return sync.__test_detectChanges(prev, next);
  return [];
}
