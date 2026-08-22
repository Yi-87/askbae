// tests/cloudfunctions/couple.unbind.test.js
// 校验 couple-unbind 的协商解除（当前模型）：协商只标记进行中，实际解除由对方经 couple-respond-unbind 完成
const cloud = require('wx-server-sdk');

cloud.getWXContext = () => ({
  OPENID: 'openid_user_a',
  APPID: 'test_appid',
  UNIONID: 'test_unionid'
});

beforeEach(() => {
  resetMockDB();
});

test('couple/unbind: negotiate marks room and returns waiting with share link', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001' }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'],
    stage: 'love', deleted_at: null
  }]);

  const handler = require('../../cloudfunctions/couple-unbind/index');
  const result = await handler.main({ action: 'negotiate' });

  expect(result.unbound).toBe(false);
  expect(result.waiting_partner).toBe(true);
  expect(result.share_link).toContain('couple_001');

  const room = getDB('couple_rooms')[0];
  expect(room.unbind_negotiating).toBe(true);
  expect(room.unbind_initiator).toBe('openid_user_a');
  expect(room.deleted_at).toBeNull();
});

test('couple/unbind: negotiate returns waiting when already negotiating', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'],
    stage: 'love', unbind_negotiating: true, deleted_at: null
  }]);

  const handler = require('../../cloudfunctions/couple-unbind/index');
  const result = await handler.main({ action: 'negotiate' });

  expect(result.unbound).toBe(false);
  expect(result.waiting_partner).toBe(true);
});

test('couple/unbind: force unbinds immediately with cooldown and reconcile notice to partner', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001' }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], deleted_at: null
  }]);

  const handler = require('../../cloudfunctions/couple-unbind/index');
  const result = await handler.main({ action: 'force' });

  expect(result.unbound).toBe(true);
  expect(result.mode).toBe('force');
  expect(result.cooldown_until).toBeDefined();

  const room = getDB('couple_rooms')[0];
  expect(room.deleted_at).toBeDefined();
  expect(room.unbind_type).toBe('force');
  expect(room.unbind_initiator).toBe('openid_user_a');

  const users = getDB('users');
  const a = users.find(u => u.openid === 'openid_user_a');
  const b = users.find(u => u.openid === 'openid_user_b');
  // 双方解除 couple_id
  expect(a.couple_id).toBeNull();
  expect(b.couple_id).toBeNull();
  // 发起者冷却期；对方收到 force_unbind 和好通知
  expect(a.cooldown_until).toBe(result.cooldown_until);
  expect(b.pending_reconcile).toMatchObject({ couple_id: 'couple_001', from: 'openid_user_a', type: 'force_unbind' });
});

test('couple/unbind: rejects invalid action', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{ _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], deleted_at: null }]);

  const handler = require('../../cloudfunctions/couple-unbind/index');
  await expect(handler.main({ action: 'maybe' })).rejects.toThrow('无效的操作');
});

test('couple/unbind: rejects when not paired', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: null }]);

  const handler = require('../../cloudfunctions/couple-unbind/index');
  await expect(handler.main({ action: 'negotiate' })).rejects.toThrow('你还没有配对');
});

test('couple/unbind: rejects when room already deleted', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{ _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], deleted_at: '2026-08-20T00:00:00.000Z' }]);

  const handler = require('../../cloudfunctions/couple-unbind/index');
  await expect(handler.main({ action: 'negotiate' })).rejects.toThrow('已经解除配对了');
});

test('couple/unbind: rejects when room has no partner', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{ _id: 'couple_001', members: ['openid_user_a'], deleted_at: null }]);

  const handler = require('../../cloudfunctions/couple-unbind/index');
  await expect(handler.main({ action: 'negotiate' })).rejects.toThrow('找不到对方');
});