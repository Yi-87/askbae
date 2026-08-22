const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const MOCK_PARTNER_OPENID = 'mock_partner_test';

// 开发者 openid 白名单 —— 留空则允许所有用户（测试阶段）
// 前端入口已由 miniprogram/utils/config.js 的 TEST_MODE 控制；上线前须填真实 openid 或下线本函数
const DEVELOPER_OPENIDS = [];

function getTodayDate() {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return shanghai.toISOString().slice(0, 10);
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  // 鉴权：白名单为空则允许所有用户
  if (DEVELOPER_OPENIDS.length > 0 && !DEVELOPER_OPENIDS.includes(OPENID)) {
    throw new Error('无权限：仅限开发者调用');
  }

  const today = getTodayDate();

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('你还没有配对');
  }

  const coupleId = users.data[0].couple_id;

  // 获取今日问题
  const dqs = await db.collection('daily_questions')
    .where({ couple_id: coupleId, date: today })
    .get();
  if (dqs.data.length === 0) {
    throw new Error('今天还没有题目');
  }

  const dq = dqs.data[0];

  // 检查 mock partner 是否已答
  const existing = await db.collection('answers')
    .where({ dq_id: dq._id, user_openid: MOCK_PARTNER_OPENID })
    .get();
  if (existing.data.length > 0) {
    throw new Error('模拟对方已回答');
  }

  // 提交模拟答案
  const mockContent = event.content || '（模拟对方的回答）';
  await db.collection('answers').add({
    data: {
      dq_id: dq._id,
      question_id: dq.question_id,
      user_openid: MOCK_PARTNER_OPENID,
      content: mockContent,
      submitted_at: new Date().toISOString()
    }
  });

  // 更新问题状态
  const allAnswers = await db.collection('answers')
    .where({ dq_id: dq._id })
    .get();

  if (allAnswers.data.length >= 2) {
    await db.collection('daily_questions').doc(dq._id).update({
      data: { status: 'revealed' }
    });
    return { status: 'revealed' };
  }

  await db.collection('daily_questions').doc(dq._id).update({
    data: { status: 'half_answered' }
  });
  return { status: 'waiting' };
};
