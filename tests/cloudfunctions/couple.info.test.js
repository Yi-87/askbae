// tests/cloudfunctions/couple.info.test.js
// 校验 couple-info：返回配对状态、双方选择进度、协商解除状态、和好请求、昵称等
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({
    OPENID: 'openid_user_a',
    APPID: 'test_appid',
    UNIONID: 'test_unionid'
  });
});

test('coupleInfo: returns paired:false when user does not exist', async () => {
  const handler = require('../../cloudfunctions/couple-info/index');
  const result = await handler.main({});
  expect(result).toEqual({ paired: false });
});

test('coupleInfo: returns paired:false with pending flags when user not paired', async () => {
  seedDB('users', [{
    _id: 'user_a', openid: 'openid_user_a', couple_id: null,
    pending_reconcile: { from: 'openid_user_b', couple_id: 'couple_001', type: 'force_unbind' }
  }]);

  const handler = require('../../cloudfunctions/couple-info/index');
  const result = await handler.main({});

  expect(result.paired).toBe(false);
  expect(result.pending_reconcile).toMatchObject({ from: 'openid_user_b' });
  expect(result.pending_reconcile_request).toBeNull();
  expect(result.cooldown_until).toBeNull();
});

test('coupleInfo: returns full paired info with stage and partner nickname', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001', nickname: '小A' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001', nickname: '小B' }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'],
    stage: 'love', difficulty: 'L1', reminder_enabled: true, l3_enabled: false,
    stage_selected_by: ['openid_user_a'], difficulty_selected_by: ['openid_user_a'],
    paired_at: '2026-08-01T00:00:00.000Z'
  }]);

  const handler = require('../../cloudfunctions/couple-info/index');
  const result = await handler.main({});

  expect(result.paired).toBe(true);
  expect(result.couple_id).toBe('couple_001');
  expect(result.stage).toBe('love');
  expect(result.difficulty).toBe('L1');
  expect(result.reminder_enabled).toBe(true);
  expect(result.l3_enabled).toBe(false);
  expect(result.partner_nickname).toBe('小B');
  expect(result.my_nickname).toBe('小A');
  // 阶段：A 已选，B 未选 → both=false
  expect(result.stage_my_selected).toBe(true);
  expect(result.stage_partner_selected).toBe(false);
  expect(result.stage_both_selected).toBe(false);
  // 难度同理
  expect(result.difficulty_partner_selected).toBe(false);
  expect(result.difficulty_both_selected).toBe(false);
  expect(result.unbind_negotiating).toBe(false);
});

test('coupleInfo: reports unbind_negotiating when partner is initiator', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001' }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'],
    unbind_negotiating: true, unbind_initiator: 'openid_user_b'
  }]);

  const handler = require('../../cloudfunctions/couple-info/index');
  const result = await handler.main({});

  expect(result.unbind_negotiating).toBe(true);
  expect(result.unbind_initiator).toBe('openid_user_b');
});

test('coupleInfo: does not report unbind_negotiating when caller is the initiator', async () => {
  seedDB('users', [
    { _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' },
    { _id: 'user_b', openid: 'openid_user_b', couple_id: 'couple_001' }
  ]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'],
    unbind_negotiating: true, unbind_initiator: 'openid_user_a'
  }]);

  const handler = require('../../cloudfunctions/couple-info/index');
  const result = await handler.main({});

  expect(result.unbind_negotiating).toBe(false);
});

test('coupleInfo: returns paired:false when room lookup fails', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  // 不填充 couple_rooms → doc().get() 会 reject

  const handler = require('../../cloudfunctions/couple-info/index');
  const result = await handler.main({});
  expect(result).toEqual({ paired: false });
});