const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { room_id, requester_openid } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!room_id) {
    throw new Error('缺少房间ID');
  }

  // 获取房间信息
  let room;
  try {
    const res = await db.collection('couple_rooms').doc(room_id).get();
    room = res.data;
  } catch (e) {
    throw new Error('房间不存在');
  }

  // 授权校验 (S-04)：调用者必须是该房间成员，防止任意用户探测房间/反查昵称
  // 注：解除配对不会清空 room.members，故解绑后发起者/对方仍可访问，不破坏和好确认流程。
  const members = room.members || [];
  if (!members.includes(OPENID)) {
    throw new Error('无权限查看该房间');
  }

  // 获取请求者的昵称（仅允许查询房间成员，杜绝任意 openid 反查）
  const targetOpenid = (requester_openid && members.includes(requester_openid))
    ? requester_openid
    : (members.find(m => m !== OPENID) || room.unbind_initiator);
  let requesterName = 'TA';
  if (targetOpenid) {
    const users = await db.collection('users').where({ openid: targetOpenid }).get();
    if (users.data.length > 0) {
      requesterName = users.data[0].nickname || 'TA';
    }
  }

  return {
    room_id: room_id,
    requester_openid: targetOpenid,
    requester_name: requesterName,
    deleted_at: room.deleted_at || null
  };
};
