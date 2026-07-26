// tests/cloudfunctions/auth.login.test.js
// auth-login 云函数使用 cloud.getWXContext() 获取 OPENID（云函数标准做法），
// 不再调用 code2Session。测试通过覆盖 getWXContext 来模拟不同用户。
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
});

test('auth/login: new user creates profile and returns openid', async () => {
  cloud.getWXContext = () => ({
    OPENID: 'wx_openid_001',
    APPID: 'test_appid',
    UNIONID: 'wx_unionid_001'
  });

  const handler = require('../../cloudfunctions/auth-login/index');
  const result = await handler.main({});

  expect(result.openid).toBe('wx_openid_001');
  expect(result.isNew).toBe(true);

  const users = getDB('users');
  expect(users.length).toBe(1);
  expect(users[0].openid).toBe('wx_openid_001');
  expect(users[0].unionid).toBe('wx_unionid_001');
  expect(users[0].couple_id).toBeNull();
  expect(users[0].created_at).toBeDefined();
});

test('auth/login: existing user returns profile with couple_id', async () => {
  cloud.getWXContext = () => ({
    OPENID: 'wx_openid_002',
    APPID: 'test_appid',
    UNIONID: 'wx_unionid_002'
  });

  seedDB('users', [{
    _id: 'user_002',
    openid: 'wx_openid_002',
    unionid: 'wx_unionid_002',
    couple_id: 'couple_abc',
    created_at: '2026-06-01T00:00:00Z'
  }]);

  const handler = require('../../cloudfunctions/auth-login/index');
  const result = await handler.main({});

  expect(result.openid).toBe('wx_openid_002');
  expect(result.isNew).toBe(false);
  expect(result.couple_id).toBe('couple_abc');
});

test('auth/login: new user without UNIONID stores empty string', async () => {
  cloud.getWXContext = () => ({
    OPENID: 'wx_openid_003',
    APPID: 'test_appid',
    UNIONID: ''
  });

  const handler = require('../../cloudfunctions/auth-login/index');
  const result = await handler.main({});

  expect(result.openid).toBe('wx_openid_003');
  expect(result.isNew).toBe(true);

  const users = getDB('users');
  expect(users[0].unionid).toBe('');
});
