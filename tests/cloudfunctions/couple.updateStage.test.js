// tests/cloudfunctions/couple.updateStage.test.js
const cloud = require('wx-server-sdk');

cloud.getWXContext = () => ({
  OPENID: 'openid_user_a',
  APPID: 'test_appid',
  UNIONID: 'test_unionid'
});

beforeEach(() => {
  resetMockDB();
});

test('couple/updateStage: single user selects - waits for partner', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], stage: 'love'
  }]);

  const handler = require('../../cloudfunctions/couple-updateStage/index');
  const result = await handler.main({ stage: 'pre_marriage' });

  // 单方选择，stage 不应更新，my_selected 应为 true
  expect(result.my_selected).toBe(true);
  expect(result.partner_selected).toBe(false);
  expect(result.both_selected).toBe(false);
  expect(result.stage).toBe('love'); // 保持原值

  const rooms = getDB('couple_rooms');
  expect(rooms[0].stage).toBe('love');
  expect(rooms[0].stage_selected_by).toEqual(['openid_user_a']);
});

test('couple/updateStage: both users select - stage updates', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001',
    members: ['openid_user_a', 'openid_user_b'],
    stage: 'love',
    stage_selected_by: ['openid_user_b'] // 对方已选
  }]);

  const handler = require('../../cloudfunctions/couple-updateStage/index');
  const result = await handler.main({ stage: 'pre_marriage' });

  // 双方都选，stage 应更新
  expect(result.my_selected).toBe(true);
  expect(result.partner_selected).toBe(true);
  expect(result.both_selected).toBe(true);
  expect(result.stage).toBe('pre_marriage');

  const rooms = getDB('couple_rooms');
  expect(rooms[0].stage).toBe('pre_marriage');
  expect(rooms[0].stage_selected_by).toEqual(['openid_user_b', 'openid_user_a']);
});

test('couple/updateStage: rejects invalid stage', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'], stage: 'love'
  }]);

  const handler = require('../../cloudfunctions/couple-updateStage/index');
  await expect(handler.main({ stage: 'friendship' })).rejects.toThrow('invalid stage');
});

test('couple/updateStage: rejects not paired', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);
  // 没有 couple_id

  const handler = require('../../cloudfunctions/couple-updateStage/index');
  await expect(handler.main({ stage: 'pre_marriage' })).rejects.toThrow('not paired');
});

test('couple/updateStage: prevents duplicate selection', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('couple_rooms', [{
    _id: 'couple_001',
    members: ['openid_user_a', 'openid_user_b'],
    stage: 'love',
    stage_selected_by: ['openid_user_a'] // 我已选过
  }]);

  const handler = require('../../cloudfunctions/couple-updateStage/index');
  const result = await handler.main({ stage: 'pre_marriage' });

  // 重复选择不报错，返回当前状态
  expect(result.my_selected).toBe(true);
  expect(result.partner_selected).toBe(false);
  expect(result.stage).toBe('love'); // 单方未完成，不更新
  expect(result.both_selected).toBe(false);

  const rooms = getDB('couple_rooms');
  // stage_selected_by 仍只有自己一个（没有重复）
  expect(rooms[0].stage_selected_by).toEqual(['openid_user_a']);
});
