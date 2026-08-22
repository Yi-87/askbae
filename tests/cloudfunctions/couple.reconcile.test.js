// tests/cloudfunctions/couple.reconcile.test.js
// 校验 couple-reconcile：对 pending_reconcile 通知的接受/拒绝
// 协商解除(negotiate_disagree)：接受则保持配对，拒绝则执行解除
// 强制解除(force_unbind)：接受则生成和好确认链接，拒绝则保持解除
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  // 默认以发起人 A（持 pending_reconcile 的一方）身份调用
  cloud.getWXContext = () => ({
    OPENID: 'openid_user_a',
    APPID: 'test_appid',
    UNIONID: 'test_unionid'
  });
});

// A 收到来自 B 的 negotiate_disagree 类 pending_reconcile（房间正协商解除中）
function seedNegotiateDisagree() {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001', pending_reconcile: { from: 'openid_user_b', couple_id: 'couple_001', type: 'negotiate_disagree' } },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001' }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'],
    unbind_negotiating: true, deleted_at: null
  }]);
}

// A 收到来自 B 的 force_unbind 类 pending_reconcile（房间已解除）
function seedForceUnbind() {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: null, pending_reconcile: { from: 'openid_user_b', couple_id: 'couple_001', type: 'force_unbind' } },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: null }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], deleted_at: '2026-08-20T00:00:00.000Z'
  }]);
}

test('reconcile: accept negotiate_disagree keeps pairing and clears room negotiation', async () => {
  seedNegotiateDisagree();

  const handler = require('../../cloudfunctions/couple-reconcile/index');
  const result = await handler.main({ action: 'accept' });

  expect(result.reconciled).toBe(true);
  expect(result.couple_id).toBe('couple_001');

  const room = getDB('couple_rooms')[0];
  expect(room.unbind_negotiating).toBe(false);
  expect(room.deleted_at).toBeNull();

  expect(getDB('users').find(u => u.openid === 'openid_user_a').pending_reconcile).toBeNull();
});

test('reconcile: reject negotiate_disagree unbinds room and users', async () => {
  seedNegotiateDisagree();

  const handler = require('../../cloudfunctions/couple-reconcile/index');
  const result = await handler.main({ action: 'reject' });

  expect(result.reconciled).toBe(false);
  expect(result.unbound).toBe(true);

  const room = getDB('couple_rooms')[0];
  expect(room.deleted_at).toBeDefined();
  expect(room.unbind_negotiating).toBe(false);

  getDB('users').forEach(u => expect(u.couple_id).toBeNull());
});

test('reconcile: reject force_unbind keeps unbound state without side effects on room', async () => {
  seedForceUnbind();

  const handler = require('../../cloudfunctions/couple-reconcile/index');
  const result = await handler.main({ action: 'reject' });

  expect(result.reconciled).toBe(false);

  const room = getDB('couple_rooms')[0];
  expect(room.deleted_at).toBeDefined();
});

test('reconcile: accept force_unbind creates reconcile share link and pending request to partner', async () => {
  seedForceUnbind();

  const handler = require('../../cloudfunctions/couple-reconcile/index');
  const result = await handler.main({ action: 'accept' });

  expect(result.reconciled).toBe(false);
  expect(result.room_id).toBe('couple_001');
  expect(result.share_link).toContain('share_type=reconcile_confirm');
  expect(result.share_link).toContain('couple_001');

  const room = getDB('couple_rooms')[0];
  expect(room.reconcile_share_link).toBe(result.share_link);
  expect(room.reconcile_share_from).toBe('openid_user_a');

  // A 自己持久化 share_link，且关闭通知
  const a = getDB('users').find(u => u.openid === 'openid_user_a');
  expect(a.pending_share_link).toBe(result.share_link);
  expect(a.pending_reconcile).toBeNull();

  // B（fromOpenid）收到 pending_reconcile_request
  const b = getDB('users').find(u => u.openid === 'openid_user_b');
  expect(b.pending_reconcile_request).toMatchObject({
    couple_id: 'couple_001',
    from: 'openid_user_a'
  });
});

test('reconcile: rejects invalid action', async () => {
  seedNegotiateDisagree();

  const handler = require('../../cloudfunctions/couple-reconcile/index');
  await expect(handler.main({ action: 'maybe' }))
    .rejects.toThrow('无效的操作');
});

test('reconcile: rejects when user does not exist', async () => {
  const handler = require('../../cloudfunctions/couple-reconcile/index');
  await expect(handler.main({ action: 'accept' }))
    .rejects.toThrow('用户不存在');
});

test('reconcile: rejects when there is no pending reconcile', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);

  const handler = require('../../cloudfunctions/couple-reconcile/index');
  await expect(handler.main({ action: 'accept' }))
    .rejects.toThrow('没有待处理的和好请求');
});