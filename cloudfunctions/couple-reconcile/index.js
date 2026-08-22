const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { action } = event; // 'accept' | 'reject'
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!['accept', 'reject'].includes(action)) {
    throw new Error('无效的操作');
  }

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0) {
    throw new Error('用户不存在');
  }

  const user = users.data[0];
  const pending = user.pending_reconcile;
  if (!pending) {
    throw new Error('没有待处理的和好请求');
  }

  const coupleId = pending.couple_id;
  const fromOpenid = pending.from;
  const reconcileType = pending.type || 'force_unbind';

  // 清除通知
  await db.collection('users').where({ openid: OPENID }).update({
    data: { pending_reconcile: null }
  });

  if (action === 'reject') {
    // 拒绝和好
    if (reconcileType === 'negotiate_disagree') {
      // B不同意解除 → A拒绝和好 → 执行解除
      await db.collection('couple_rooms').doc(coupleId).update({
        data: {
          deleted_at: new Date().toISOString(),
          unbind_negotiating: false,
          unbind_partner_response: 'disagree'
        }
      });
      await db.collection('users').where({ couple_id: coupleId }).update({
        data: { couple_id: null }
      });
      return { reconciled: false, unbound: true };
    } else {
      // force_unbind → B拒绝和好 → 保持解除状态
      return { reconciled: false };
    }
  }

  // ===== 接受和好 =====
  // 协商解除场景：B不同意解除 → A接受和好 → 保持配对，取消解除
  if (reconcileType === 'negotiate_disagree') {
    await db.collection('couple_rooms').doc(coupleId).update({
      data: {
        unbind_negotiating: false,
        unbind_partner_response: 'disagree'
      }
    });
    return { reconciled: true, couple_id: coupleId };
  }

  // 强制解除场景：B想和好 → 生成分享链接给A确认（不立即恢复）
  // 设置 pending_reconcile_request 给发起人A
  await db.collection('users').where({ openid: fromOpenid }).update({
    data: {
      pending_reconcile_request: {
        couple_id: coupleId,
        from: OPENID,
        at: new Date().toISOString()
      }
    }
  });

  // 持久化 share_link 到房间记录 + B的用户记录，B重进小程序不丢失
  const shareLink = `/pages/share/share?share_type=reconcile_confirm&room_id=${coupleId}&requester=${OPENID}`;
  await db.collection('couple_rooms').doc(coupleId).update({
    data: {
      reconcile_share_link: shareLink,
      reconcile_share_from: OPENID
    }
  });
  // 同时保存到B的用户记录，确保B重进小程序能恢复shareLink
  await db.collection('users').where({ openid: OPENID }).update({
    data: { pending_share_link: shareLink }
  });

  return { 
    reconciled: false, 
    room_id: coupleId,
    share_link: shareLink,
    message: '已发送和好请求，等待对方确认'
  };
};
