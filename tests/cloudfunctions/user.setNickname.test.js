// tests/cloudfunctions/user.setNickname.test.js
// 校验 user-setNickname：昵称校验与保存
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({ OPENID: 'openid_user_a', APPID: 'test_appid', UNIONID: 'test_unionid' });
});

test('setNickname: trims and saves nickname', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);

  const handler = require('../../cloudfunctions/user-setNickname/index');
  const result = await handler.main({ nickname: '  小A  ' });

  expect(result).toEqual({ success: true, nickname: '小A' });
  expect(getDB('users')[0].nickname).toBe('小A');
});

test('setNickname: rejects empty nickname', async () => {
  const handler = require('../../cloudfunctions/user-setNickname/index');
  await expect(handler.main({ nickname: '' })).rejects.toThrow('昵称不能为空');
});

test('setNickname: rejects whitespace-only nickname', async () => {
  const handler = require('../../cloudfunctions/user-setNickname/index');
  await expect(handler.main({ nickname: '   ' })).rejects.toThrow('昵称不能为空');
});

test('setNickname: rejects nickname over 20 chars', async () => {
  const handler = require('../../cloudfunctions/user-setNickname/index');
  await expect(handler.main({ nickname: 'x'.repeat(21) })).rejects.toThrow('昵称不能超过20个字符');
});