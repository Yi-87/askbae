const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { requester, response } = event; // response: 'agree' | 'disagree'
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!['agree', 'disagree'].includes(response)) {
    throw new Error('无效的响应');
  }

  if (!requester) {
    throw new Error('缺少请求者ID');
  }

  // 验证：当前用户(OPENID)必须有 pending_reconcile_request，且 from === requester
  // 这是强制解除场景：B想和好 → 给A设置 pending_reconcile_request → A响应
  const currentUser = await db.collection('users').where({ openid: OPENID }).get();
  if (currentUser.data.length === 0) {
    throw new Error('用户不存在');
  }

  const user = currentUser.data[0];
  const pendingRequest = user.pending_reconcile_request;
  if (!pendingRequest || pendingRequest.from !== requester) {
    throw new Error('没有来自该用户的和好请求');
  }

  const coupleId = pendingRequest.couple_id;

  // 清除当前用户的 pending_reconcile_request
  await db.collection('users').where({ openid: OPENID }).update({
    data: { pending_reconcile_request: null }
  });

  if (response === 'disagree') {
    // 拒绝和好：保持解除状态，清除双方的 share_link
    await db.collection('users').where({ openid: requester }).update({
      data: { pending_reconcile_request: null }
    });
    // 清除 B（requester）的 pending_share_link
    await db.collection('users').where({ openid: requester }).update({
      data: { pending_share_link: null }
    });
    await db.collection('couple_rooms').doc(coupleId).update({
      data: {
        reconcile_share_link: null,
        reconcile_share_from: null
      }
    });
    return { reconciled: false };
  }

  // ===== 同意和好：恢复配对 =====
  // 检查房间是否存在
  let room;
  try {
    const res = await db.collection('couple_rooms').doc(coupleId).get();
    room = res.data;
  } catch (e) {
    throw new Error('配对关系不存在');
  }

  if (!room.deleted_at) {
    throw new Error('该配对未被解除');
  }

  // 检查双方是否都单身
  const requesterUsers = await db.collection('users').where({ openid: requester }).get();
  if (requesterUsers.data.length === 0 || requesterUsers.data[0].couple_id) {
    throw new Error('对方已和他人配对');
  }
  if (user.couple_id) {
    throw new Error('你已和他人配对');
  }

  // 恢复房间
  await db.collection('couple_rooms').doc(coupleId).update({
    data: {
      deleted_at: null,
      unbind_type: null,
      unbind_initiator: null,
      force_unbind_at: null,
      unbind_negotiating: false,
      unbind_partner_response: null,
      unbind_confirmations: []
    }
  });

  // 双方重新绑定
  await db.collection('users').where({ openid: OPENID }).update({
    data: {
      couple_id: coupleId,
      cooldown_until: null
    }
  });
  await db.collection('users').where({ openid: requester }).update({
    data: { couple_id: coupleId }
  });

  return { reconciled: true, couple_id: coupleId };
};
