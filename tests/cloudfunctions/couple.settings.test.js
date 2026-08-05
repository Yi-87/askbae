// tests/cloudfunctions/couple.settings.test.js
const cloud = require('wx-server-sdk');

cloud.getWXContext = () => ({
  OPENID: 'openid_user_a',
  APPID: 'test_appid',
  UNIONID: 'test_unionid'
});

beforeEach(() => {
  resetMockDB();
});

test('couple/settings: difficulty - single user selects, both_selected=false', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b']
  }]);

  const handler = require('../../cloudfunctions/couple-settings/index');
  const result = await handler.main({ difficulty: 'L0' });

  expect(result.my_selected).toBe(true);
  expect(result.partner_selected).toBe(false);
  expect(result.both_selected).toBe(false);

  const rooms = getDB('couple_rooms');
  // 单方选择时，difficulty 不变，存到 difficulty_pending
  expect(rooms[0].difficulty).toBeUndefined();
  expect(rooms[0].difficulty_pending).toBe('L0');
  expect(rooms[0].difficulty_selected_by).toEqual(['openid_user_a']);
});

test('couple/settings: difficulty - both users select, difficulty updates', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001',
    members: ['openid_user_a', 'openid_user_b'],
    difficulty_selected_by: ['openid_user_b']
  }]);

  const handler = require('../../cloudfunctions/couple-settings/index');
  const result = await handler.main({ difficulty: 'L1' });

  expect(result.both_selected).toBe(true);

  const rooms = getDB('couple_rooms');
  expect(rooms[0].difficulty).toBe('L1');
  expect(rooms[0].difficulty_selected_by).toEqual(['openid_user_b', 'openid_user_a']);
});

test('couple/settings: reminder_enabled updates immediately', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b']
  }]);

  const handler = require('../../cloudfunctions/couple-settings/index');
  const result = await handler.main({ reminder_enabled: true });

  expect(result.success).toBe(true);

  const rooms = getDB('couple_rooms');
  expect(rooms[0].reminder_enabled).toBe(true);
});

test('couple/settings: l3_enabled updates immediately', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b']
  }]);

  const handler = require('../../cloudfunctions/couple-settings/index');
  const result = await handler.main({ l3_enabled: true });

  expect(result.success).toBe(true);

  const rooms = getDB('couple_rooms');
  expect(rooms[0].l3_enabled).toBe(true);
});

test('couple/settings: rejects not paired', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);

  const handler = require('../../cloudfunctions/couple-settings/index');
  await expect(handler.main({ difficulty: 'L0' })).rejects.toThrow('not paired');
});

test('couple/settings: rejects invalid difficulty', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b']
  }]);

  const handler = require('../../cloudfunctions/couple-settings/index');
  await expect(handler.main({ difficulty: 'L99' })).rejects.toThrow('invalid difficulty');
});
