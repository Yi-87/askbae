// tests/cloudfunctions/couple.respondReconcile.test.js
// 校验 couple-respond-reconcile：和好请求响应（agree 恢复配对 / disagree 保持解除并清除 share 链接）
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  // 默认以用户 B（被解除方、收到和好请求的一方）身份调用
  cloud.getWXContext = () => ({
    OPENID: 'openid_user_b',
    APPID: 'test_appid',
    UNIONID: 'test_unionid'
  });
});

// B 持有来自 A（requester）的 pending_reconcile_request，房间已解除，双方单身
function seedDisagreeScenario() {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: null, pending_reconcile_request: null, pending_share_link: 'rlx_abc' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: null, pending_reconcile_request: { from: 'openid_user_a', couple_id: 'couple_001' } }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001',
    members: ['openid_user_a', 'openid_user_b'],
    deleted_at: '2026-08-20T00:00:00.000Z',
    reconcile_share_link: 'rlx_abc',
    reconcile_share_from: 'openid_user_a',
    unbind_negotiating: false
  }]);
}

test('respondReconcile: agree restores pairing for both users and room', async () => {
  seedDisagreeScenario();

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  const result = await handler.main({ requester: 'openid_user_a', response: 'agree' });

  expect(result.reconciled).toBe(true);
  expect(result.couple_id).toBe('couple_001');

  const room = getDB('couple_rooms')[0];
  expect(room.deleted_at).toBeNull();
  expect(room.unbind_negotiating).toBe(false);

  const users = getDB('users');
  const a = users.find(u => u.openid === 'openid_user_a');
  const b = users.find(u => u.openid === 'openid_user_b');
  expect(a.couple_id).toBe('couple_001');
  expect(b.couple_id).toBe('couple_001');
  expect(b.pending_reconcile_request).toBeNull();
  expect(b.cooldown_until).toBeNull();
});

test('respondReconcile: disagree keeps unbind and clears share links', async () => {
  seedDisagreeScenario();

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  const result = await handler.main({ requester: 'openid_user_a', response: 'disagree' });

  expect(result.reconciled).toBe(false);

  const room = getDB('couple_rooms')[0];
  expect(room.deleted_at).toBeDefined();
  expect(room.reconcile_share_link).toBeNull();
  expect(room.reconcile_share_from).toBeNull();

  const a = getDB('users').find(u => u.openid === 'openid_user_a');
  expect(a.pending_reconcile_request).toBeNull();
  expect(a.pending_share_link).toBeNull();

  const b = getDB('users').find(u => u.openid === 'openid_user_b');
  expect(b.pending_reconcile_request).toBeNull();
});

test('respondReconcile: rejects invalid response', async () => {
  seedDisagreeScenario();

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  await expect(handler.main({ requester: 'openid_user_a', response: 'maybe' }))
    .rejects.toThrow('无效的响应');
});

test('respondReconcile: rejects missing requester', async () => {
  seedDisagreeScenario();

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  await expect(handler.main({ response: 'agree' }))
    .rejects.toThrow('缺少请求者ID');
});

test('respondReconcile: rejects when response user has no pending request from requester', async () => {
  seedDB('users', [
    { _id: 'user_b', openid: 'openid_user_b', couple_id: null }
  ]);

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  await expect(handler.main({ requester: 'openid_user_a', response: 'agree' }))
    .rejects.toThrow('没有来自该用户的和好请求');
});

test('respondReconcile: rejects agree when room does not exist', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: null },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: null, pending_reconcile_request: { from: 'openid_user_a', couple_id: 'couple_001' } }
  ]);

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  await expect(handler.main({ requester: 'openid_user_a', response: 'agree' }))
    .rejects.toThrow('配对关系不存在');
});

test('respondReconcile: rejects agree when room was not unbound', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: null },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: null, pending_reconcile_request: { from: 'openid_user_a', couple_id: 'couple_001' } }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], deleted_at: null
  }]);

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  await expect(handler.main({ requester: 'openid_user_a', response: 'agree' }))
    .rejects.toThrow('该配对未被解除');
});

test('respondReconcile: rejects agree when requester is already paired', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'other_room' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: null, pending_reconcile_request: { from: 'openid_user_a', couple_id: 'couple_001' } }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], deleted_at: '2026-08-20T00:00:00.000Z'
  }]);

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  await expect(handler.main({ requester: 'openid_user_a', response: 'agree' }))
    .rejects.toThrow('对方已和他人配对');
});

test('respondReconcile: rejects agree when responder is already paired', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: null },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'other_room', pending_reconcile_request: { from: 'openid_user_a', couple_id: 'couple_001' } }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], deleted_at: '2026-08-20T00:00:00.000Z'
  }]);

  const handler = require('../../cloudfunctions/couple-respond-reconcile/index');
  await expect(handler.main({ requester: 'openid_user_a', response: 'agree' }))
    .rejects.toThrow('你已和他人配对');
});