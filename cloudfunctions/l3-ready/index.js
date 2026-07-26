const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!record_id) {
    throw new Error('record_id is required');
  }

  const dqs = await db.collection('daily_questions').doc(record_id).get();
  if (!dqs.data) {
    throw new Error('question not found');
  }

  const dq = dqs.data;
  if (dq.sensitivity !== 'L3') {
    throw new Error('not an L3 question');
  }

  const readyOpenids = dq.ready_openids || [];
  if (readyOpenids.includes(OPENID)) {
    return { ready_openids: readyOpenids, both_ready: readyOpenids.length >= 2, text: readyOpenids.length >= 2 ? dq.text : null };
  }

  readyOpenids.push(OPENID);
  const bothReady = readyOpenids.length >= 2;

  const updateData = { ready_openids: readyOpenids };
  if (bothReady) {
    updateData.status = 'pending';
  }

  await db.collection('daily_questions').doc(record_id).update({ data: updateData });

  return {
    ready_openids: readyOpenids,
    both_ready: bothReady,
    text: bothReady ? dq.text : null
  };
};