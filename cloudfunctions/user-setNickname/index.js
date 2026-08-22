const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { nickname } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!nickname || !nickname.trim()) {
    throw new Error('昵称不能为空');
  }

  if (nickname.length > 20) {
    throw new Error('昵称不能超过20个字符');
  }

  await db.collection('users').where({ openid: OPENID }).update({
    data: { nickname: nickname.trim() }
  });

  return { success: true, nickname: nickname.trim() };
};
