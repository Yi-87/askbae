const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0) {
    return { paired: false };
  }

  const user = users.data[0];
  if (!user.couple_id) {
    return {
      paired: false,
      pending_reconcile: user.pending_reconcile || null,
      pending_reconcile_request: user.pending_reconcile_request || null,
      pending_share_link: user.pending_share_link || null,
      cooldown_until: user.cooldown_until || null
    };
  }

  try {
    const room = await db.collection('couple_rooms').doc(user.couple_id).get();
    const roomData = room.data;

    // 计算双方选择状态
    const members = roomData.members || [];
    const partnerOpenid = members.find(m => m !== OPENID);
    const stageSelectedBy = roomData.stage_selected_by || [];
    const difficultySelectedBy = roomData.difficulty_selected_by || [];
    const stageMySelected = stageSelectedBy.includes(OPENID);
    const stagePartnerSelected = partnerOpenid ? stageSelectedBy.includes(partnerOpenid) : false;
    const stageBothSelected = stageMySelected && stagePartnerSelected;
    const difficultyMySelected = difficultySelectedBy.includes(OPENID);
    const difficultyPartnerSelected = partnerOpenid ? difficultySelectedBy.includes(partnerOpenid) : false;
    const difficultyBothSelected = difficultyMySelected && difficultyPartnerSelected;

    // 协商解除：对方已发起但尚未响应
    const unbindNegotiating = roomData.unbind_negotiating === true && 
      roomData.unbind_initiator !== OPENID &&
      !roomData.deleted_at;

    // 获取对方昵称
    let partnerNickname = '';
    if (partnerOpenid) {
      const partnerUsers = await db.collection('users').where({ openid: partnerOpenid }).get();
      if (partnerUsers.data.length > 0) {
        partnerNickname = partnerUsers.data[0].nickname || '';
      }
    }

    return {
      paired: true,
      couple_id: user.couple_id,
      stage: roomData.stage || 'love',
      difficulty: roomData.difficulty || 'all',
      reminder_enabled: roomData.reminder_enabled || false,
      l3_enabled: roomData.l3_enabled || false,
      created_at: roomData.paired_at || roomData.created_at,
      pending_reconcile: user.pending_reconcile || null,
      // 双方选择状态
      stage_my_selected: stageMySelected,
      stage_partner_selected: stagePartnerSelected,
      stage_both_selected: stageBothSelected,
      difficulty_my_selected: difficultyMySelected,
      difficulty_partner_selected: difficultyPartnerSelected,
      difficulty_both_selected: difficultyBothSelected,
      // 协商解除状态
      unbind_negotiating: unbindNegotiating,
      unbind_initiator: roomData.unbind_initiator || null,
      // 和好请求通知（B想和好，A来确认）
      pending_reconcile_request: user.pending_reconcile_request || null,
      // 对方昵称
      partner_nickname: partnerNickname,
      my_nickname: user.nickname || ''
    };
  } catch (e) {
    return { paired: false };
  }
};
