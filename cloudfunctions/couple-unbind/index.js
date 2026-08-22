const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const COOLDOWN_DAYS = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

exports.main = async (event) => {
  const { action } = event; // 'negotiate' | 'force'
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();
  const _ = db.command;

  if (!['negotiate', 'force'].includes(action)) {
    throw new Error('无效的操作');
  }

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('你还没有配对');
  }

  const coupleId = users.data[0].couple_id;
  let room;
  try {
    const rooms = await db.collection('couple_rooms').doc(coupleId).get();
    room = rooms.data;
  } catch (e) {
    throw new Error('配对关系不存在');
  }

  if (room.deleted_at) {
    throw new Error('已经解除配对了');
  }

  // ===== 协商解除：标记为协商中，等待对方响应 =====
  if (action === 'negotiate') {
    // 检查是否已经在协商中
    if (room.unbind_negotiating) {
      return { unbound: false, waiting_partner: true, mode: 'negotiate', room_id: coupleId };
    }

    // 找出对方openid
    const members = room.members || [];
    const partnerOpenid = members.find(m => m !== OPENID);
    if (!partnerOpenid) {
      throw new Error('找不到对方');
    }

    // 标记房间为协商解除中
    await db.collection('couple_rooms').doc(coupleId).update({
      data: {
        unbind_negotiating: true,
        unbind_initiator: OPENID,
        unbind_partner_response: null,
        unbind_type: 'negotiate'
      }
    });

    return { 
      unbound: false, 
      waiting_partner: true, 
      mode: 'negotiate', 
      room_id: coupleId,
      share_link: `/pages/share/share?share_type=negotiate_unbind&room_id=${coupleId}&requester=${OPENID}`
    };
  }

  // ===== 强制解除：单方面立即生效，发起者3天冷却期 =====
  const members = room.members || [];
  const partnerOpenid = members.find(m => m !== OPENID);
  if (!partnerOpenid) {
    throw new Error('找不到对方');
  }

  const now = new Date();
  const cooldownUntil = new Date(now.getTime() + COOLDOWN_DAYS * MS_PER_DAY).toISOString();

  // 标记房间为已删除
  await db.collection('couple_rooms').doc(coupleId).update({
    data: {
      deleted_at: now.toISOString(),
      unbind_type: 'force',
      unbind_initiator: OPENID,
      force_unbind_at: now.toISOString(),
      unbind_negotiating: false,
      unbind_partner_response: null
    }
  });

  // 双方都解除couple_id
  await db.collection('users').where({ couple_id: coupleId }).update({
    data: { couple_id: null }
  });

  // 发起者：设置冷却期
  await db.collection('users').where({ openid: OPENID }).update({
    data: { cooldown_until: cooldownUntil }
  });

  // 对方：设置和好邀请通知
  await db.collection('users').where({ openid: partnerOpenid }).update({
    data: {
      pending_reconcile: {
        couple_id: coupleId,
        from: OPENID,
        at: now.toISOString(),
        type: 'force_unbind'
      }
    }
  });

  return {
    unbound: true,
    mode: 'force',
    cooldown_until: cooldownUntil
  };
};
