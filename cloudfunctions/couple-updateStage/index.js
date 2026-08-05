const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const VALID_STAGES = ['love', 'pre_marriage', 'marriage'];

exports.main = async (event) => {
  const { stage } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!VALID_STAGES.includes(stage)) {
    throw new Error('invalid stage');
  }

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('not paired');
  }

  const coupleId = users.data[0].couple_id;
  const room = await db.collection('couple_rooms').doc(coupleId).get();

  // 记录本人已选，记录"对方是谁"
  const members = room.data.members || [];
  const myIndex = members.indexOf(OPENID);
  const stageSelectedBy = room.data.stage_selected_by || [];

  // 防止重复选择
  if (stageSelectedBy.includes(OPENID)) {
    return {
      stage: room.data.stage,
      my_selected: true,
      partner_selected: stageSelectedBy.length === 2,
      both_selected: stageSelectedBy.length === 2
    };
  }

  stageSelectedBy.push(OPENID);

  // 计算对方是否已选
  const partnerSelected = stageSelectedBy.length === 2;
  // 当双方都选了才更新 stage
  const finalStage = partnerSelected ? stage : (room.data.stage || 'love');

  await db.collection('couple_rooms').doc(coupleId).update({
    data: {
      stage: finalStage,
      stage_selected_by: stageSelectedBy
    }
  });

  return {
    stage: finalStage,
    my_selected: true,
    partner_selected: partnerSelected,
    both_selected: partnerSelected
  };
};
