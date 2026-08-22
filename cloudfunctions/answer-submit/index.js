const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id, content } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!content || !content.trim()) {
    throw new Error('请填写答案');
  }

  if (!record_id) {
    throw new Error('缺少题目ID');
  }

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('你还没有配对');
  }

  const dqs = await db.collection('daily_questions').doc(record_id).get();
  if (!dqs.data) {
    throw new Error('题目不存在');
  }

  if (dqs.data.sensitivity === 'L3') {
    const readyOpenids = dqs.data.ready_openids || [];
    if (readyOpenids.length < 2) {
      throw new Error('L3 问题尚未双方确认');
    }
  }

  if (dqs.data.status === 'revealed') {
    throw new Error('题目已揭晓，无法再回答');
  }

  // 授权校验：调用者所属房间须与该题一致，防止向他人题目写入答案 (S-03)
  if (!users.data[0].couple_id || users.data[0].couple_id !== dqs.data.couple_id) {
    throw new Error('无权限回答该题目');
  }

  const existing = await db.collection('answers')
    .where({ dq_id: record_id, user_openid: OPENID })
    .get();
  if (existing.data.length > 0) {
    throw new Error('你已经回答过了');
  }

  await db.collection('answers').add({
    data: {
      dq_id: record_id,
      question_id: dqs.data.question_id,
      user_openid: OPENID,
      content: content.trim(),
      submitted_at: new Date().toISOString()
    }
  });

  const allAnswers = await db.collection('answers')
    .where({ dq_id: record_id })
    .get();

  if (allAnswers.data.length >= 2) {
    await db.collection('daily_questions').doc(record_id).update({
      data: { status: 'revealed' }
    });
    return { status: 'revealed' };
  }

  await db.collection('daily_questions').doc(record_id).update({
    data: { status: 'half_answered' }
  });
  return { status: 'waiting' };
};