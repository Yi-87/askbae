// tests/cloudfunctions/past.delete.test.js
// 校验 past-delete：隐藏一条过往关系
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({ OPENID: 'openid_user_a', APPID: 'test_appid', UNIONID: 'test_unionid' });
});

test('pastDelete: hides partner and returns success', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', hidden_past_partners: [] }]);

  const handler = require('../../cloudfunctions/past-delete/index');
  const result = await handler.main({ partner_openid: 'openid_user_b' });

  expect(result).toEqual({ success: true });
  expect(getDB('users')[0].hidden_past_partners).toContain('openid_user_b');
});

test('pastDelete: returns already_hidden when partner already hidden (no duplicate)', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', hidden_past_partners: ['openid_user_b'] }]);

  const handler = require('../../cloudfunctions/past-delete/index');
  const result = await handler.main({ partner_openid: 'openid_user_b' });

  expect(result).toEqual({ success: true, already_hidden: true });
  expect(getDB('users')[0].hidden_past_partners).toEqual(['openid_user_b']);
});

test('pastDelete: rejects missing partner id', async () => {
  const handler = require('../../cloudfunctions/past-delete/index');
  await expect(handler.main({})).rejects.toThrow('缺少对方ID');
});

test('pastDelete: rejects when user does not exist', async () => {
  const handler = require('../../cloudfunctions/past-delete/index');
  await expect(handler.main({ partner_openid: 'openid_user_b' })).rejects.toThrow('用户不存在');
});