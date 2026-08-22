const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const VALID_DIFFICULTIES = ['all', 'L0', 'L1', 'L2', 'L3'];

exports.main = async (event) => {
  const { difficulty, reminder_enabled, l3_enabled } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (difficulty !== undefined && !VALID_DIFFICULTIES.includes(difficulty)) {
    throw new Error('无效的难度设置');
  }

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('你还没有配对');
  }

  const coupleId = users.data[0].couple_id;
  const room = await db.collection('couple_rooms').doc(coupleId).get();

  const updateData = {};
  let mySelected = false;
  let partnerSelected = false;
  let bothSelected = false;

  // 难度：双方联动
  if (difficulty !== undefined) {
    const difficultySelectedBy = room.data.difficulty_selected_by || [];
    if (!difficultySelectedBy.includes(OPENID)) {
      difficultySelectedBy.push(OPENID);
    }
    mySelected = true;
    partnerSelected = difficultySelectedBy.length === 2;
    bothSelected = partnerSelected;
    // 双方都选完才生效，使用最后选择者的值
    if (bothSelected) {
      updateData.difficulty = difficulty;
      updateData.difficulty_pending = null;
    } else {
      // 先存当前选择
      updateData.difficulty_pending = difficulty;
    }
    updateData.difficulty_selected_by = difficultySelectedBy;
  }

  // 提醒：个人设置
  if (reminder_enabled !== undefined) {
    updateData.reminder_enabled = reminder_enabled;
  }

  // L3：个人设置
  if (l3_enabled !== undefined) {
    updateData.l3_enabled = l3_enabled;
  }

  if (Object.keys(updateData).length === 0) {
    throw new Error('没有需要更新的设置');
  }

  await db.collection('couple_rooms').doc(coupleId).update({ data: updateData });

  return {
    success: true,
    my_selected: mySelected,
    partner_selected: partnerSelected,
    both_selected: bothSelected
  };
};
