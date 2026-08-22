# 安全最佳实践审计报告

**项目**：恋爱100问 · 微信小程序（前端 WXML/WXSS/JS + 云端 Node.js 云函数 `wx-server-sdk`）
**审计依据**：`security-best-practices` 技能（支持语言 JS，无 Node 专用文档，按通用后端安全原则 + 通用前端安全特约审查）
**日期**：2026-08-22

## 执行摘要

本项目整体结构清晰，配对类、历史类云函数大多做了 `OPENID` 归属校验（`couple-info`、`past-history`、`past-couples` 等）。但存在一个**系统性访问控制漏洞族**：多个云函数信任客户端传入的 `record_id` / `room_id`，未校验调用者是否属于该记录所属的房间，存在对象级越权（IDOR）风险。报告聚焦最关键的发现。

前端为小程序 WXML 数据绑定，无 `innerHTML`/`eval`/`postMessage` 等 Web DOM 注入面；本项目使用云数据库自动生成的随机 `_id`（非自增 ID），符合通用安全建议。

---

## 关键发现（Critical / 高）

### S-01（CRITICAL）answer-reveal 无对象级授权，可越权读取他方私密答案

**位置**：`cloudfunctions/answer-reveal/index.js` L4-L31

**证据**：
```javascript
const { record_id } = event;            // 完全信任客户端
const dqs = await db.collection('daily_questions').doc(record_id).get();
...
const answers = await db.collection('answers').where({ dq_id: record_id }).get();
const partnerAnswer = answers.data.find(a => a.user_openid !== OPENID);
return { ..., partner_answer: { content: partnerAnswer.content } };
```

**问题**：整个函数**从未校验** `OPENID` 是否是 `record_id` 对应房间的成员。任何能拿到/猜到一个 `record_id` 的调用者，即可在题目处于 `revealed` 状态下读到该对情侣的非 L3 私密答案。

**影响（一句话）**：任一用户可越权读取其他情侣已揭晓的非 L3 私密回答内容（IDOR / Broken Object Level Authorization）。

**修复**：先查出 `daily_questions`，取其 `couple_id`，再校验 `couple_rooms.doc(couple_id).members` 是否包含 `OPENID`，不包含则抛错拒答。
**缓解**（纵深防御）：配对成功后再放行；记录对陌生 `record_id` 的访问 `fail 记录` 以便排查。

> ✅ **状态：已修复（2026-08-22）** — 已在 `answer-reveal/index.js` L21-L31 加入房间成员校验；测试新增越权拒绝用例并全部通过。

---

### S-02（HIGH，仅测试期）测试用云函数对全部用户开放

**位置**：`cloudfunctions/test-partnerAnswer/index.js` L7、L20；`cloudfunctions/test-mockPair/index.js`（白名单置空）

**证据**：
```javascript
const DEVELOPER_OPENIDS = [];   // 留空则允许所有用户
if (DEVELOPER_OPENIDS.length > 0 && !DEVELOPER_OPENIDS.includes(OPENID)) {
  throw new Error('无权限：仅限开发者调用');
}
```
且 `pages/index/index.wxml` L73 的「测试：模拟对方回答」按钮、`pages/profile/profile.js` 的调试弹窗对真实用户可见。

**影响**：任何用户可调用 `test-partnerAnswer` 往自己的今日题目注入一条假伴侣答案，污染 `answers` 集合数据；上线后是隐藏后门。

**修复（上线前必须）**：将 `DEVELOPER_OPENIDS` 填回真实开发者 openid（或删除这组云函数与前端测试按钮），确认测试期功能后一并下线。
> 说明：该白名单是为你当前测试便利而主动置空的，属**有意的临时覆盖**；建议在项目文档中记录，避免误上线。

---

## 中等发现（Medium）

### S-03（MEDIUM）answer-submit 未校验调用者属于 record 所属房间

**位置**：`cloudfunctions/answer-submit/index.js` L17-L20

**证据**：
```javascript
const users = ...where({ openid: OPENID }).get();
if (users.data.length === 0 || !users.data[0].couple_id) {
  throw new Error('你还没有配对');
}
// 未确认 users.data[0].couple_id 与 daily_questions 的 couple_id 一致
```
自 `couple_id` 仅判断「存在」，未判断「与 dq 的 couple_id 匹配」。若攻击者持有属于别的房间的 `record_id`，可在他人题目里写入自己的答案，破坏数据。

**修复**：比对 `user.couple_id === dq.couple_id` 后再写入。

> ✅ **状态：已修复（2026-08-22）** — 已在 `answer-submit/index.js` L38-L41 加入房间归属比对。

---

### S-04（MEDIUM）share-getRoomInfo 无成员校验，可查任意房间/用户昵称

**位置**：`cloudfunctions/share-getRoomInfo/index.js` L4-L31

**证据**：
```javascript
const { room_id, requester_openid } = event;   // 均来自客户端
const res = await db.collection('couple_rooms').doc(room_id).get();
const targetOpenid = requester_openid || ...;
const users = await db.collection('users').where({ openid: targetOpenid }).get();
return { ..., requester_name: requesterName };
```

**问题**：此前为了解绑后仍可访问而移除了成员校验。副作用是任意用户可对任意 `room_id` 探测房间是否存在，并据 `requester_openid`（若已知）反查用户昵称。

**影响**：信息泄露面扩大；房间 id / openid 为随机值，实际被利用难度较低，但应收回。

**修复**：改为「成员校验 或 携带一次性且过期失效的分享 token（如 `reconcile_share_from` 校验）」二选一放行，而非无条件开放。

---

## 低 / 提示（Low / informational）

### S-05（LOW）云环境 ID 硬编码于前端
`miniprogram/app.js` L10 `wx.cloud.init({ env: 'cloud1-d5gn9537i36303503' })`。env id 非机密，但建议收敛到统一配置，方便多环境切换。

### S-06（LOW）缺少服务端限流/防枚举
`answer-reveal`、`share-getRoomInfo` 等读取型接口无频率限制。作为纵深防御建议对异常访问模式加计数与告警。

---

## 修复建议优先级

1. 先修 **S-01**（越权读私密答案，最高影响）；修法最小 diff，仅加房间成员校验。
2. 测试期结束 **S-02** 必须收敛（白名单/下线）。
3. 顺带修 **S-03**（一处比对）与 **S-04**（token 化分享）。
4. **S-05/S-06** 可后续处理。

> 说明：技能内置参考仅含 Web 前端与特定 Web 框架的 Node 文档，无微信云函数专用文档，敏感点按通用后端「对象级授权 + 最小权限」原则判定（OWASP TOP 10 A01-Broken Access Control）。