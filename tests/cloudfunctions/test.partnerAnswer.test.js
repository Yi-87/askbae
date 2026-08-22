// tests/cloudfunctions/test.partnerAnswer.test.js
// 校验 test-partnerAnswer：模拟对方回答今日题目
const cloud = require('wx-server-sdk');

function todayShanghai() {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return shanghai.toISOString().slice(0, 10);
}

beforeEach(() => {
  resetMockDB();
  cloud.getWXContext = () => ({ OPENID: 'openid_user_a', APPID: 'test_appid', UNIONID: 'test_unionid' });
});

function seedPairedTodayQuestion() {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('daily_questions', [{
    _id: 'dq_001', couple_id: 'couple_001', date: todayShanghai(), question_id: 'q1', status: 'half_answered'
  }]);
}

test('partnerAnswer: submits mock answer and returns waiting when user not yet answered', async () => {
  seedPairedTodayQuestion();
  // 用户尚未作答，mock 提交后仅 1 条答案 → waiting

  const handler = require('../../cloudfunctions/test-partnerAnswer/index');
  const result = await handler.main({});

  expect(result.status).toBe('waiting');
  expect(getDB('daily_questions')[0].status).toBe('half_answered');
  expect(getDB('answers')).toHaveLength(1);
  expect(getDB('answers')[0].user_openid).toBe('mock_partner_test');
});

test('partnerAnswer: returns revealed when both partners present', async () => {
  seedPairedTodayQuestion();
  seedDB('answers', [{ _id: 'a1', dq_id: 'dq_001', user_openid: 'openid_user_a', content: '我的答案' }]);
  // 另外再有一个答案则长度=2（真实双方 + mock 会=3）；此处仅测 mock 加一条后>=2
  const handler = require('../../cloudfunctions/test-partnerAnswer/index');
  const result = await handler.main({ content: '（模拟对方的回答）' });

  // 用户已答 + mock 提交 = 2 条 → revealed
  expect(result.status).toBe('revealed');
  expect(getDB('daily_questions')[0].status).toBe('revealed');
});

test('partnerAnswer: rejects when mock partner already answered', async () => {
  seedPairedTodayQuestion();
  seedDB('answers', [
    { _id: 'a1', dq_id: 'dq_001', user_openid: 'mock_partner_test', content: '已有' }
  ]);

  const handler = require('../../cloudfunctions/test-partnerAnswer/index');
  await expect(handler.main({})).rejects.toThrow('模拟对方已回答');
});

test('partnerAnswer: rejects when not paired', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: null }]);

  const handler = require('../../cloudfunctions/test-partnerAnswer/index');
  await expect(handler.main({})).rejects.toThrow('你还没有配对');
});

test('partnerAnswer: rejects when no question today', async () => {
  seedDB('users', [{ _id: 'user_a', openid: 'openid_user_a', couple_id: 'couple_001' }]);
  seedDB('daily_questions', [{
    _id: 'dq_001', couple_id: 'couple_001', date: '1999-01-01', question_id: 'q1', status: 'pending'
  }]);

  const handler = require('../../cloudfunctions/test-partnerAnswer/index');
  await expect(handler.main({})).rejects.toThrow('今天还没有题目');
});