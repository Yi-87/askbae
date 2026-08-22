// tests/cloudfunctions/couple.respondUnbind.test.js
// 校验 couple-respond-unbind：协商解除中的对方响应（agree 解除 / disagree 取消并表达和好）
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  // 默认以用户 B（非发起人）身份调用
  cloud.getWXContext = () => ({
    OPENID: 'openid_user_b',
    APPID: 'test_appid',
    UNIONID: 'test_unionid'
  });
});

function seedNegotiatingRoom() {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001' }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001',
    members: ['openid_user_a', 'openid_user_b'],
    stage: 'love',
    unbind_negotiating: true,
    unbind_initiator: 'openid_user_a',
    deleted_at: null
  }]);
}

test('respondUnbind: agree unbinds room and sets 3-day cooldown on both users', async () => {
  seedNegotiatingRoom();

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  const result = await handler.main({ room_id: 'couple_001', response: 'agree' });

  expect(result.unbound).toBe(true);
  expect(result.cooldown_until).toBeDefined();
  const cd = new Date(result.cooldown_until).getTime();
  expect(cd - Date.now()).toBeGreaterThan(2 * 24 * 60 * 60 * 1000);
  expect(cd - Date.now()).toBeLessThan(4 * 24 * 60 * 60 * 1000);

  const room = getDB('couple_rooms')[0];
  expect(room.deleted_at).toBeDefined();
  expect(room.unbind_negotiating).toBe(false);
  expect(room.unbind_partner_response).toBe('agree');

  const users = getDB('users');
  users.forEach(u => {
    expect(u.couple_id).toBeNull();
    expect(u.cooldown_until).toBe(result.cooldown_until);
  });
});

test('respondUnbind: disagree cancels negotiation and notifies initiator via pending_reconcile', async () => {
  seedNegotiatingRoom();

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  const result = await handler.main({ room_id: 'couple_001', response: 'disagree' });

  expect(result.unbound).toBe(false);
  expect(result.reconcile_requested).toBe(true);

  const room = getDB('couple_rooms')[0];
  expect(room.unbind_negotiating).toBe(false);
  expect(room.unbind_partner_response).toBe('disagree');
  expect(room.deleted_at).toBeNull();

  // 发起人 A 收到 pending_reconcile
  const initiator = getDB('users').find(u => u.openid === 'openid_user_a');
  expect(initiator.pending_reconcile).toMatchObject({
    couple_id: 'couple_001',
    from: 'openid_user_b',
    type: 'negotiate_disagree'
  });
});

test('respondUnbind: rejects invalid response', async () => {
  seedNegotiatingRoom();

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  await expect(handler.main({ room_id: 'couple_001', response: 'maybe' }))
    .rejects.toThrow('无效的响应');
});

test('respondUnbind: rejects missing room id', async () => {
  seedNegotiatingRoom();

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  await expect(handler.main({ response: 'agree' }))
    .rejects.toThrow('缺少房间ID');
});

test('respondUnbind: rejects room that does not exist', async () => {
  seedNegotiatingRoom();

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  await expect(handler.main({ room_id: 'couple_nope', response: 'agree' }))
    .rejects.toThrow('配对关系不存在');
});

test('respondUnbind: rejects when room is not negotiating', async () => {
  seedDB('users', [{ _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'],
    unbind_negotiating: false, unbind_initiator: 'openid_user_a'
  }]);

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  await expect(handler.main({ room_id: 'couple_001', response: 'agree' }))
    .rejects.toThrow('该房间不在协商解除状态');
});

test('respondUnbind: rejects when initiator responds to own request', async () => {
  cloud.getWXContext = () => ({
    OPENID: 'openid_user_a',
    APPID: 'test_appid',
    UNIONID: 'test_unionid'
  });
  seedNegotiatingRoom();

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  await expect(handler.main({ room_id: 'couple_001', response: 'agree' }))
    .rejects.toThrow('你不能响应自己的请求');
});

test('respondUnbind: rejects caller who is not a room member', async () => {
  cloud.getWXContext = () => ({
    OPENID: 'openid_evil',
    APPID: 'test_appid',
    UNIONID: 'test_unionid'
  });
  seedNegotiatingRoom();

  const handler = require('../../cloudfunctions/couple-respond-unbind/index');
  await expect(handler.main({ room_id: 'couple_001', response: 'agree' }))
    .rejects.toThrow('你不是该配对的成员');
});