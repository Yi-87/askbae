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
      cooldown_until: user.cooldown_until || null
    };
  }

  try {
    const room = await db.collection('couple_rooms').doc(user.couple_id).get();
    const roomData = room.data;

    // 计算双方选择状态
    const stageSelectedBy = roomData.stage_selected_by || [];
    const difficultySelectedBy = roomData.difficulty_selected_by || [];
    const stageMySelected = stageSelectedBy.includes(OPENID);
    const stagePartnerSelected = stageSelectedBy.length === 2;
    const stageBothSelected = stagePartnerSelected;
    const difficultyMySelected = difficultySelectedBy.includes(OPENID);
    const difficultyPartnerSelected = difficultySelectedBy.length === 2;
    const difficultyBothSelected = difficultyPartnerSelected;

    return {
      paired: true,
      couple_id: user.couple_id,
      stage: roomData.stage || 'love',
      difficulty: roomData.difficulty || 'all',
      reminder_enabled: roomData.reminder_enabled || false,
      l3_enabled: roomData.l3_enabled || false,
      created_at: roomData.created_at,
      pending_reconcile: user.pending_reconcile || null,
      // 双方选择状态
      stage_my_selected: stageMySelected,
      stage_partner_selected: stagePartnerSelected,
      stage_both_selected: stageBothSelected,
      difficulty_my_selected: difficultyMySelected,
      difficulty_partner_selected: difficultyPartnerSelected,
      difficulty_both_selected: difficultyBothSelected
    };
  } catch (e) {
    return { paired: false };
  }
};
