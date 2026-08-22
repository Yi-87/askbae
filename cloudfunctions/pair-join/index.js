const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { code } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!code || !/^\d{6}$/.test(code)) {
    throw new Error('邀请码无效');
  }

  const invites = await db.collection('invites').where({ code, used: false }).get();
  if (invites.data.length === 0) {
    throw new Error('邀请码无效');
  }

  const invite = invites.data[0];
  if (invite.creator_openid === OPENID) {
    throw new Error('不能和自己配对');
  }

  if (new Date(invite.expires_at) < new Date()) {
    throw new Error('邀请码无效');
  }

  // 检查加入者冷却期（强制解绑后3天内不能配对）
  const myUser = await db.collection('users').where({ openid: OPENID }).get();
  if (myUser.data.length > 0 && myUser.data[0].couple_id) {
    throw new Error('你已经配对了');
  }
  if (myUser.data.length > 0 && myUser.data[0].cooldown_until) {
    const cooldown = new Date(myUser.data[0].cooldown_until);
    if (cooldown > new Date()) {
      throw new Error('冷却期内，' + myUser.data[0].cooldown_until.slice(0, 10) + ' 之后才能配对');
    }
  }

  // 检查创建者冷却期（防止冷却期内创建的邀请码被使用）
  const creatorUser = await db.collection('users').where({ openid: invite.creator_openid }).get();
  if (creatorUser.data.length > 0 && creatorUser.data[0].cooldown_until) {
    const cooldown = new Date(creatorUser.data[0].cooldown_until);
    if (cooldown > new Date()) {
      throw new Error('对方处于冷却期，暂时无法配对');
    }
  }

  // 检查创建者是否已经和别人配对了
  if (creatorUser.data.length > 0 && creatorUser.data[0].couple_id) {
    throw new Error('对方已经配对了');
  }

  const coupleRoom = {
    members: [invite.creator_openid, OPENID],
    stage: 'love',
    difficulty: 'all',
    stage_selected_by: [],
    difficulty_selected_by: [],
    timezone: 'Asia/Shanghai',
    paired_at: new Date().toISOString()
  };
  const roomResult = await db.collection('couple_rooms').add({ data: coupleRoom });
  const coupleId = roomResult._id;

  await db.collection('invites').doc(invite._id).update({ data: { used: true } });
  await db.collection('users').where({ openid: invite.creator_openid }).update({ data: { couple_id: coupleId } });
  await db.collection('users').where({ openid: OPENID }).update({ data: { couple_id: coupleId } });

  return { success: true, couple_id: coupleId };
};