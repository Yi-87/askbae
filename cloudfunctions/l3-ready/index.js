const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!record_id) {
    throw new Error('缺少题目ID');
  }

  let dq;
  try {
    const dqs = await db.collection('daily_questions').doc(record_id).get();
    dq = dqs.data;
  } catch (e) {
    // 真实云环境中 doc().get() 对不存在文档会 reject
    throw new Error('题目不存在');
  }
  if (dq.sensitivity !== 'L3') {
    throw new Error('不是 L3 敏感问题');
  }

  // 越权校验：调用者必须属于该题所属配对
  const userRes = await db.collection('users').where({ openid: OPENID }).get();
  const callerCoupleId = (userRes.data[0] && userRes.data[0].couple_id) || null;
  if (!callerCoupleId || callerCoupleId !== dq.couple_id) {
    throw new Error('无权限操作该题目');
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