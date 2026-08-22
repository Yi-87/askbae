// tests/cloudfunctions/past.couples.test.js
// 校验 past-couples：按对方归组历史配对、统计回答数、排除已隐藏、按结束时间排序
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({ OPENID: 'openid_user_a', APPID: 'test_appid', UNIONID: 'test_unionid' });
});

test('pastCouples: groups rooms by partner with counts and sorts by last ended desc', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);
  seedDB('couple_rooms', [
    { _id: 'c1', members: ['openid_user_a', 'openid_user_b'], stage: 'love', paired_at: '2026-07-01', deleted_at: '2026-08-21' },
    { _id: 'c2', members: ['openid_user_a', 'openid_user_b'], stage: 'deep', paired_at: '2026-08-01', deleted_at: '2026-08-22' },
    { _id: 'c3', members: ['openid_user_a', 'openid_user_c'], stage: 'love', paired_at: '2026-07-15', deleted_at: '2026-08-01' }
  ]);
  seedDB('daily_questions', [
    { _id: 'dq1', couple_id: 'c1', status: 'revealed' },
    { _id: 'dq2', couple_id: 'c1', status: 'revealed' },
    { _id: 'dq3', couple_id: 'c2', status: 'revealed' },
    { _id: 'dq4', couple_id: 'c3', status: 'revealed' },
    { _id: 'dq5', couple_id: 'c2', status: 'pending' } // 未揭示不计入
  ]);

  const handler = require('../../cloudfunctions/past-couples/index');
  const result = await handler.main({});

  expect(result.list).toHaveLength(2);
  // 按 last_ended_at 降序：B(08-22) → C(08-01)
  expect(result.list[0].partner_openid).toBe('openid_user_b');
  expect(result.list[1].partner_openid).toBe('openid_user_c');

  const b = result.list[0];
  expect(b.segments).toHaveLength(2);
  expect(b.segments_count).toBe(2);
  expect(b.total_answered_count).toBe(3); // c1(2) + c2(1)，dq5 pending 不计
  expect(b.first_paired_at).toBe('2026-07-01');
  expect(b.last_ended_at).toBe('2026-08-22');
});

test('pastCouples: excludes partners from hidden_past_partners', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', hidden_past_partners: ['openid_user_d'] }]);
  seedDB('couple_rooms', [
    { _id: 'c1', members: ['openid_user_a', 'openid_user_b'], deleted_at: '2026-08-21' },
    { _id: 'c2', members: ['openid_user_a', 'openid_user_d'], deleted_at: '2026-08-22' }
  ]);

  const handler = require('../../cloudfunctions/past-couples/index');
  const result = await handler.main({});

  expect(result.list).toHaveLength(1);
  expect(result.list[0].partner_openid).toBe('openid_user_b');
});

test('pastCouples: returns empty list when no past couples', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);

  const handler = require('../../cloudfunctions/past-couples/index');
  const result = await handler.main({});
  expect(result.list).toEqual([]);
});

test('pastCouples: rejects when user does not exist', async () => {
  const handler = require('../../cloudfunctions/past-couples/index');
  await expect(handler.main({})).rejects.toThrow('用户不存在');
});