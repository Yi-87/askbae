// tests/cloudfunctions/l3.ready.test.js
// 校验 l3-ready：L3 敏感问题的查看确认（双方都 ready 才允许查看）
const cloud = require('wx-server-sdk');

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({
    OPENID: 'openid_user_a',
    APPID: 'test_appid',
    UNIONID: 'test_unionid'
  });
});

const l3Question = {
  _id: 'dq_001',
  couple_id: 'couple_001',
  sensitivity: 'L3',
  text: '只有双方都确认才能看到的敏感内容',
  status: 'pending'
};

function seedPairedUser() {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
}

test('l3Ready: marks user ready when alone, no text revealed', async () => {
  seedPairedUser();
  seedDB('daily_questions', [l3Question]);

  const handler = require('../../cloudfunctions/l3-ready/index');
  const result = await handler.main({ record_id: 'dq_001' });

  expect(result.ready_openids).toEqual(['openid_user_a']);
  expect(result.both_ready).toBe(false);
  expect(result.text).toBeNull();

  const dq = getDB('daily_questions')[0];
  expect(dq.ready_openids).toEqual(['openid_user_a']);
});

test('l3Ready: reveals text when both partners ready and sets status pending', async () => {
  seedPairedUser();
  seedDB('daily_questions', [{ ...l3Question, ready_openids: ['openid_user_b'] }]);

  const handler = require('../../cloudfunctions/l3-ready/index');
  const result = await handler.main({ record_id: 'dq_001' });

  expect(result.ready_openids).toEqual(['openid_user_b', 'openid_user_a']);
  expect(result.both_ready).toBe(true);
  expect(result.text).toBe(l3Question.text);

  const dq = getDB('daily_questions')[0];
  expect(dq.status).toBe('pending');
});

test('l3Ready: is idempotent when user already ready (no duplicate)', async () => {
  seedPairedUser();
  seedDB('daily_questions', [{ ...l3Question, ready_openids: ['openid_user_a', 'openid_user_b'] }]);

  const handler = require('../../cloudfunctions/l3-ready/index');
  const result = await handler.main({ record_id: 'dq_001' });

  expect(result.ready_openids).toEqual(['openid_user_a', 'openid_user_b']);
  expect(result.both_ready).toBe(true);
  // 已 ready 时不允许其他成员重复加入
  expect(result.ready_openids).toHaveLength(2);
});

test('l3Ready: rejects missing record id', async () => {
  const handler = require('../../cloudfunctions/l3-ready/index');
  await expect(handler.main({})).rejects.toThrow('缺少题目ID');
});

test('l3Ready: rejects when question does not exist', async () => {
  const handler = require('../../cloudfunctions/l3-ready/index');
  await expect(handler.main({ record_id: 'dq_nope' })).rejects.toThrow('题目不存在');
});

test('l3Ready: rejects when question is not L3', async () => {
  seedPairedUser();
  seedDB('daily_questions', [{ _id: 'dq_002', couple_id: 'couple_001', sensitivity: 'L2', text: '普通问题', status: 'pending' }]);

  const handler = require('../../cloudfunctions/l3-ready/index');
  await expect(handler.main({ record_id: 'dq_002' })).rejects.toThrow('不是 L3 敏感问题');
});

test('l3Ready: rejects caller who does not belong to the question couple (越权)', async () => {
  // 用户属于 couple_001，但题目属于 couple_999
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('daily_questions', [{ _id: 'dq_003', couple_id: 'couple_999', sensitivity: 'L3', text: '别人的私密', status: 'pending' }]);

  const handler = require('../../cloudfunctions/l3-ready/index');
  await expect(handler.main({ record_id: 'dq_003' })).rejects.toThrow('无权限操作该题目');

  const dq = getDB('daily_questions')[0];
  expect(dq.ready_openids || []).not.toContain('openid_user_a');
});