const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { room_id, response } = event; // response: 'agree' | 'disagree'
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!['agree', 'disagree'].includes(response)) {
    throw new Error('无效的响应');
  }

  if (!room_id) {
    throw new Error('缺少房间ID');
  }

  // 获取房间信息
  let room;
  try {
    const res = await db.collection('couple_rooms').doc(room_id).get();
    room = res.data;
  } catch (e) {
    throw new Error('配对关系不存在');
  }

  // 验证：房间必须处于协商解除状态
  if (!room.unbind_negotiating) {
    throw new Error('该房间不在协商解除状态');
  }

  // 验证：当前用户必须是对方（非发起人）
  const members = room.members || [];
  const initiator = room.unbind_initiator;
  if (OPENID === initiator) {
    throw new Error('你不能响应自己的请求');
  }
  if (!members.includes(OPENID)) {
    throw new Error('你不是该配对的成员');
  }

  if (response === 'agree') {
    // 同意解除：执行解绑
    const now = new Date();
    const cooldownUntil = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString();

    await db.collection('couple_rooms').doc(room_id).update({
      data: {
        deleted_at: now.toISOString(),
        unbind_negotiating: false,
        unbind_partner_response: 'agree'
      }
    });

    // 双方解除 couple_id 并设置3天冷却期
    await db.collection('users').where({ couple_id: room_id }).update({
      data: { couple_id: null, cooldown_until: cooldownUntil }
    });

    return { unbound: true, cooldown_until: cooldownUntil };
  } else {
    // 不同意（想和好）：取消协商解除，给发起人发送和好通知
    await db.collection('couple_rooms').doc(room_id).update({
      data: {
        unbind_negotiating: false,
        unbind_partner_response: 'disagree'
      }
    });

    // 给发起人发送 pending_reconcile_request 通知
    // 这是对方通过"不同意解除"表达的和好意愿
    await db.collection('users').where({ openid: initiator }).update({
      data: {
        pending_reconcile: {
          couple_id: room_id,
          from: OPENID,
          at: new Date().toISOString(),
          type: 'negotiate_disagree'
        }
      }
    });

    return { unbound: false, reconcile_requested: true };
  }
};
