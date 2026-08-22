// tests/cloudfunctions/share.getRoomInfo.test.js
// 校验 share-getRoomInfo 的访问控制 (S-04)：成员可查、非成员拒绝
const cloud = require('wx-server-sdk');

cloud.getWXContext = () => ({
  OPENID: 'openid_user_a',
  APPID: 'test_appid',
  UNIONID: 'test_unionid'
});

beforeEach(() => {
  resetMockDB();
});

test('share/getRoomInfo: room member can get requester nickname', async () => {
  seedDB('couple_rooms', [{ _id: 'couple_001', members: ['openid_user_a', 'openid_user_b'] }]);
  seedDB('users', [{ _id: 'user_b', openid: 'openid_user_b', nickname: '小B' }]);

  const handler = require('../../cloudfunctions/share-getRoomInfo/index');
  const result = await handler.main({ room_id: 'couple_001', requester_openid: 'openid_user_b' });

  expect(result.requester_name).toBe('小B');
});

test('share/getRoomInfo: rejects caller who is not a room member (越权拒绝)', async () => {
  seedDB('couple_rooms', [{ _id: 'couple_002', members: ['openid_user_b', 'openid_user_c'] }]);
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', nickname: '小A' }]);

  const handler = require('../../cloudfunctions/share-getRoomInfo/index');
  await expect(handler.main({ room_id: 'couple_002', requester_openid: 'openid_user_a' }))
    .rejects.toThrow('无权限查看该房间');
});