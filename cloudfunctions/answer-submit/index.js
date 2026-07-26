const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id, content } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!content || !content.trim()) {
    throw new Error('content required');
  }

  if (!record_id) {
    throw new Error('record_id required');
  }

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('not paired');
  }

  const dqs = await db.collection('daily_questions').doc(record_id).get();
  if (!dqs.data) {
    throw new Error('question not found');
  }

  if (dqs.data.sensitivity === 'L3') {
    const readyOpenids = dqs.data.ready_openids || [];
    if (readyOpenids.length < 2) {
      throw new Error('L3 question not ready');
    }
  }

  const existing = await db.collection('answers')
    .where({ dq_id: record_id, user_openid: OPENID })
    .get();
  if (existing.data.length > 0) {
    throw new Error('already answered');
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