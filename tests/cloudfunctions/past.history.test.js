// tests/cloudfunctions/past.history.test.js
// 校验 past-history：查询与指定对方的历史已回答题目，L3 隐藏对方答案
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({ OPENID: 'openid_user_a', APPID: 'test_appid', UNIONID: 'test_unionid' });
});

test('pastHistory: returns revealed questions with both answers, L3 masks partner answer', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);
  seedDB('couple_rooms', [{ _id: 'c1', members: ['openid_user_a', 'openid_user_b'], deleted_at: '2026-08-20' }]);
  seedDB('daily_questions', [
    { _id: 'dq1', question_id: 'q1', couple_id: 'c1', status: 'revealed', text: '第一次见面？', dimension: 'D1', sensitivity: 'L0', date: '2026-08-01' },
    { _id: 'dq2', question_id: 'q2', couple_id: 'c1', status: 'revealed', text: '私密问题？', dimension: 'D2', sensitivity: 'L3', date: '2026-08-02' },
    { _id: 'dq3', question_id: 'q3', couple_id: 'c1', status: 'pending', text: '未揭示', dimension: 'D3', sensitivity: 'L0', date: '2026-08-03' }
  ]);
  seedDB('answers', [
    { _id: 'a1', dq_id: 'dq1', user_openid: 'openid_user_a', content: '2020年' },
    { _id: 'a2', dq_id: 'dq1', user_openid: 'openid_user_b', content: '2019年' },
    { _id: 'a3', dq_id: 'dq2', user_openid: 'openid_user_a', content: '我的秘密' },
    { _id: 'a4', dq_id: 'dq2', user_openid: 'openid_user_b', content: '对方的秘密' }
  ]);

  const handler = require('../../cloudfunctions/past-history/index');
  const result = await handler.main({ partner_openid: 'openid_user_b' });

  // 只有 revealed 的 dq1、dq2（dq3 pending 不计入）
  expect(result.items).toHaveLength(2);

  const normal = result.items.find(i => i.question_id === 'q1');
  expect(normal.my_answer).toBe('2020年');
  expect(normal.partner_answer).toBe('2019年');

  const l3 = result.items.find(i => i.question_id === 'q2');
  expect(l3.my_answer).toBe('我的秘密');
  expect(l3.partner_answer).toBe('（已私密保留）');
});

test('pastHistory: returns empty items when no revealed questions', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);
  seedDB('couple_rooms', [{ _id: 'c1', members: ['openid_user_a', 'openid_user_b'], deleted_at: '2026-08-20' }]);
  seedDB('daily_questions', [
    { _id: 'dq1', couple_id: 'c1', status: 'pending', text: '未揭示', dimension: 'D1', sensitivity: 'L0', date: '2026-08-01' }
  ]);

  const handler = require('../../cloudfunctions/past-history/index');
  const result = await handler.main({ partner_openid: 'openid_user_b' });
  expect(result.items).toEqual([]);
});

test('pastHistory: rejects when no past relationship with partner', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a' }]);
  seedDB('couple_rooms', [{ _id: 'c1', members: ['openid_user_a', 'openid_user_z'], deleted_at: '2026-08-20' }]);

  const handler = require('../../cloudfunctions/past-history/index');
  await expect(handler.main({ partner_openid: 'openid_user_b' })).rejects.toThrow('与该用户没有过往关系');
});

test('pastHistory: rejects missing partner id', async () => {
  const handler = require('../../cloudfunctions/past-history/index');
  await expect(handler.main({})).rejects.toThrow('缺少对方ID');
});

test('pastHistory: rejects when user does not exist', async () => {
  const handler = require('../../cloudfunctions/past-history/index');
  await expect(handler.main({ partner_openid: 'openid_user_b' })).rejects.toThrow('用户不存在');
});