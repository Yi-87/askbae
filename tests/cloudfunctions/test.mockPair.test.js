// tests/cloudfunctions/test.mockPair.test.js
// 校验 test-mockPair：模拟配对（测试专用），创建 mock 伴侣房间并绑定当前用户
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({ OPENID: 'openid_user_a', APPID: 'test_appid', UNIONID: 'test_unionid' });
});

test('mockPair: creates mock room and links current user', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: null }]);

  const handler = require('../../cloudfunctions/test-mockPair/index');
  const result = await handler.main({});

  expect(result.success).toBe(true);
  expect(result.mock_partner).toBe('mock_partner_test');

  const room = getDB('couple_rooms').find(r => r._id === result.couple_id);
  expect(room).toBeDefined();
  expect(room.members).toContain('openid_user_a');
  expect(room.members).toContain('mock_partner_test');
  expect(room.is_test).toBe(true);

  expect(getDB('users')[0].couple_id).toBe(result.couple_id);
});

test('mockPair: re-sets old pairing and deletes old room when already paired', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'old_room' }]);
  seedDB('couple_rooms', [{ _id: 'old_room', members: ['openid_user_a', 'openid_user_b'] }]);

  const handler = require('../../cloudfunctions/test-mockPair/index');
  const result = await handler.main({});

  expect(result.couple_id).not.toBe('old_room');
  expect(getDB('couple_rooms').find(r => r._id === 'old_room').deleted_at).toBeDefined();
  expect(getDB('users')[0].couple_id).toBe(result.couple_id);
});