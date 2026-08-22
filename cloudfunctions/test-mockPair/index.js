const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const MOCK_PARTNER_OPENID = 'mock_partner_test';

// 开发者 openid 白名单 —— 留空则允许所有用户（测试阶段）
// 前端入口已由 miniprogram/utils/config.js 的 TEST_MODE 控制；上线前须填真实 openid 或下线本函数
const DEVELOPER_OPENIDS = [];

exports.main = async () => {
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  // 鉴权：白名单为空则允许所有用户（测试阶段）
  if (DEVELOPER_OPENIDS.length > 0 && !DEVELOPER_OPENIDS.includes(OPENID)) {
    throw new Error('无权限：仅限开发者调用');
  }

  // 已配对则先解绑
  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length > 0 && users.data[0].couple_id) {
    const oldCoupleId = users.data[0].couple_id;
    try {
      await db.collection('couple_rooms').doc(oldCoupleId).update({
        data: { deleted_at: new Date().toISOString() }
      });
    } catch (e) { /* 忽略 */ }
    await db.collection('users').where({ openid: OPENID }).update({
      data: { couple_id: null }
    });
  }

  // 创建模拟 couple_room
  const coupleRoom = {
    members: [OPENID, MOCK_PARTNER_OPENID],
    stage: 'love',
    difficulty: 'all',
    stage_selected_by: [],
    difficulty_selected_by: [],
    timezone: 'Asia/Shanghai',
    paired_at: new Date().toISOString(),
    is_test: true
  };
  const roomResult = await db.collection('couple_rooms').add({ data: coupleRoom });
  const coupleId = roomResult._id;

  // 更新当前用户
  if (users.data.length > 0) {
    await db.collection('users').where({ openid: OPENID }).update({
      data: { couple_id: coupleId }
    });
  } else {
    await db.collection('users').add({
      data: {
        openid: OPENID,
        couple_id: coupleId,
        created_at: new Date().toISOString()
      }
    });
  }

  return { success: true, couple_id: coupleId, mock_partner: MOCK_PARTNER_OPENID };
};
