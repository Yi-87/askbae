const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!record_id) {
    throw new Error('缺少题目ID');
  }

  const dqs = await db.collection('daily_questions').doc(record_id).get();
  if (!dqs.data) {
    throw new Error('题目不存在');
  }

  const dq = dqs.data;
  const isL3 = dq.sensitivity === 'L3';

  // 授权校验：调用者必须是该题目所属房间的成员，防止越权读取他方私密答案 (S-01)
  if (!dq.couple_id) {
    throw new Error('题目无关联房间');
  }
  const roomRes = await db.collection('couple_rooms').doc(dq.couple_id).get();
  if (!roomRes.data) {
    throw new Error('房间不存在');
  }
  if (!(roomRes.data.members || []).includes(OPENID)) {
    throw new Error('无权限查看该题目');
  }

  if (dq.status !== 'revealed') {
    return { status: 'waiting' };
  }

  const answers = await db.collection('answers')
    .where({ dq_id: record_id })
    .get();

  const myAnswer = answers.data.find(a => a.user_openid === OPENID);
  const partnerAnswer = answers.data.find(a => a.user_openid !== OPENID);

  return {
    status: 'revealed',
    record_id: record_id,
    question_id: dq.question_id,
    text: dq.text,
    dimension: dq.dimension,
    sensitivity: dq.sensitivity,
    my_answer: myAnswer ? { content: myAnswer.content } : null,
    partner_answer: partnerAnswer
      ? { content: isL3 ? '（已私密保留）' : partnerAnswer.content }
      : null
  };
};