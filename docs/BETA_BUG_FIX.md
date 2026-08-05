# 体验版 Bug 修复指南

> 3 个 Bug，按优先级排序。每个 Bug 包含：现象描述、根因分析、修复代码。
> 基线目录：`04_source/`

---

## Bug 1：新手指南"开始"按钮无反应

### 现象
新手指南页面，点击"开始"按钮没有任何反应，不跳转、不报错。

### 根因
"开始"按钮的 `bindtap` 事件处理器缺失或未正确绑定导航跳转。工程师 agent 新建了 onboarding 页面，但按钮点击后没有调用 `wx.navigateTo` 或 `wx.switchTab`。

### 修复方案

#### 方案 A：如果 onboarding 是独立页面（如 `pages/onboarding/onboarding`）

在 onboarding 页面的 JS 文件中，找到"开始"按钮的点击处理函数，确保它跳转到首页或配对页：

```javascript
// pages/onboarding/onboarding.js
onStart() {
  // 检查用户是否已配对，决定跳转目标
  const app = getApp();
  if (app.globalData && app.globalData.coupleId) {
    wx.switchTab({ url: '/pages/index/index' });
  } else {
    wx.redirectTo({ url: '/pages/pair/pair' });
  }
},

onSkip() {
  // "跳过，直接进入"按钮
  wx.switchTab({ url: '/pages/index/index' });
}
```

在 WXML 中确认按钮绑定：

```xml
<button bindtap="onStart" class="start-btn">开始</button>
<text bindtap="onSkip" class="skip-link">跳过，直接进入</text>
```

#### 方案 B：如果 onboarding 是 index 页面的一个状态（status === 'onboarding'）

在 `pages/index/index.js` 中找到 onboarding 相关的状态切换逻辑，确保"开始"按钮触发状态变更：

```javascript
onStartOnboarding() {
  // 标记新手指南已完成（可用缓存或全局变量）
  wx.setStorageSync('onboarding_done', true);
  this.setData({ status: 'loading' });
  this.loadToday();
}
```

在 `pages/index/index.wxml` 中确认绑定：

```xml
<view wx:elif="{{status === 'onboarding'}}" class="onboarding">
  <!-- onboarding 内容 -->
  <button bindtap="onStartOnboarding">开始</button>
  <text bindtap="onSkipOnboarding">跳过，直接进入</text>
</view>
```

#### 检查清单
- [ ] 确认 WXML 中按钮有 `bindtap` 属性
- [ ] 确认 JS 中函数名与 `bindtap` 值完全一致（区分大小写）
- [ ] 确认跳转目标页面已在 `app.json` 的 `pages` 中注册
- [ ] 如果跳转的是 tabBar 页面，必须用 `wx.switchTab`，不能用 `wx.navigateTo`

---

## Bug 2：配对页报错 "cooldown active"

### 现象
配对页面点击"邀请 TA"按钮后，显示红色错误文字："cooldown active, cannot pair until 2026-07-29"。用户无法进行配对操作。

### 根因
工程师 agent 在 `pair-createInvite` 云函数中添加了冷却期（cooldown）逻辑，但该逻辑存在 Bug：
1. 首次配对的用户也被错误地触发了冷却期检查
2. 冷却期的日期计算有误，导致显示一个未来的日期
3. 冷却期检查可能查询了错误的数据库字段

### 修复方案

#### 2.1 修改 `cloudfunctions/pair-createInvite/index.js`

移除或修复 cooldown 逻辑。MVP 阶段建议直接移除冷却期：

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  // 检查是否已配对
  const existing = await db.collection('users').where({ openid: OPENID }).get();
  if (existing.data.length > 0 && existing.data[0].couple_id) {
    throw new Error('already paired');
  }

  // 移除 cooldown 逻辑 —— MVP 阶段不需要
  // 如果需要保留 cooldown，请确保：
  // 1. 只在用户曾解绑后才触发
  // 2. 冷却期从解绑时间开始计算，不是从当前时间
  // 3. 冷却期合理（如 24 小时，不是 2 天）

  // 生成邀请码
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  await db.collection('invites').add({
    data: {
      code,
      creator_openid: OPENID,
      expires_at: expiresAt,
      used: false,
      created_at: new Date().toISOString()
    }
  });

  return { code, expires_at: expiresAt };
};
```

#### 2.2 如果工程师 agent 修改了 `pair.js` 添加了 cooldown 检查

检查 `miniprogram/pages/pair/pair.js`，如果前端也有 cooldown 判断逻辑，一并移除：

```javascript
// miniprogram/pages/pair/pair.js
// 移除任何形如以下的前端 cooldown 检查：
// if (cooldownActive) { ... }
// const cooldownUntil = ...
```

确保 `onCreateInvite` 方法简洁直接：

```javascript
onCreateInvite() {
  api.createInvite().then(res => {
    this.setData({ role: 'creator', myCode: res.code, expiresAt: res.expires_at });
  }).catch(e => {
    wx.showToast({ title: e.message, icon: 'none' });
  });
},
```

#### 2.3 关于"测试模式：独自配对"

截图中底部有"测试模式：独自配对"功能。如果工程师 agent 添加了这个功能，确保它能正常工作。如果不需要可以移除。如果保留，确保：

1. 点击后自动创建邀请码并用当前用户身份加入
2. 或调用专门的测试云函数模拟配对

#### 检查清单
- [ ] `pair-createInvite` 云函数中无 cooldown 判断逻辑
- [ ] 前端 `pair.js` 中无 cooldown 判断逻辑
- [ ] 修改后重新部署云函数：右键 `cloudfunctions/pair-createInvite` → 上传并部署
- [ ] 重新上传小程序代码

---

## Bug 3：阶段选择不持久 + 缺少阶段说明

### 现象
1. 在"我的"页面选择了"婚前版"，切换到其他页面再回来，又变回"恋爱版"
2. 没有新手引导说明各阶段的区别，用户不知道该选哪个

### 根因分析

#### 问题 3a：阶段不持久

当前 `profile.js` 的 `onShow` 方法：

```javascript
onShow() {
    api.todayQuestion().then(q => {
      if (q.stage) this.setData({ stage: q.stage });  // BUG 在这里
    }).catch(() => {});
},
```

**问题**：`onShow` 每次显示页面时都调用 `todayQuestion()`，并从返回的**每日题目**中读取 `stage`。但每日题目是在当天首次请求时创建的，创建时的 stage 被写死到了 `daily_questions` 记录中。用户后来通过 `onStageChange` 更新了 `couple_rooms.stage`，但今天的 `daily_questions` 记录里的 `stage` 字段没有更新。所以 `onShow` 读到的还是旧 stage，覆盖了 UI。

#### 问题 3b：缺少阶段说明

当前 profile 页面的 WXML 中，三个阶段按钮没有描述文字，用户不知道各阶段的区别。

### 修复方案

#### 3.1 新建云函数 `couple-info`（获取情侣房间信息）

```bash
mkdir -p cloudfunctions/couple-info
```

创建 `cloudfunctions/couple-info/index.js`：

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0) {
    return { paired: false };
  }

  const coupleId = users.data[0].couple_id;
  if (!coupleId) {
    return { paired: false };
  }

  const roomRes = await db.collection('couple_rooms').doc(coupleId).get();
  if (!roomRes.data) {
    return { paired: false };
  }

  return {
    paired: true,
    couple_id: coupleId,
    stage: roomRes.data.stage || 'love',
    paired_at: roomRes.data.paired_at
  };
};
```

创建 `cloudfunctions/couple-info/package.json`：

```json
{
  "name": "couple-info",
  "version": "1.0.0",
  "description": "获取情侣房间信息",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

#### 3.2 在 `miniprogram/utils/api.js` 中添加接口

在 `api.js` 的 `module.exports` 中添加：

```javascript
coupleInfo: () => callFn('couple-info'),
```

完整的 `api.js`：

```javascript
function callFn(name, data = {}) {
  return wx.cloud.callFunction({ name, data }).then(res => res.result);
}
module.exports = {
  login: (code) => callFn('auth-login', { code }),
  createInvite: () => callFn('pair-createInvite'),
  join: (code) => callFn('pair-join', { code }),
  todayQuestion: () => callFn('question-today'),
  swapQuestion: () => callFn('question-swap'),
  submitAnswer: (recordId, content) => callFn('answer-submit', { record_id: recordId, content }),
  revealAnswer: (recordId) => callFn('answer-reveal', { record_id: recordId }),
  readyQuestion: (recordId) => callFn('question-ready', { record_id: recordId }),
  historyList: () => callFn('history-list'),
  coupleInfo: () => callFn('couple-info'),
  updateStage: (stage) => callFn('couple-updateStage', { stage }),
  unbind: (action) => callFn('couple-unbind', { action })
};
```

#### 3.3 修改 `miniprogram/pages/profile/profile.js`

将整个文件替换为：

```javascript
const api = require('../../utils/api');

const STAGE_INFO = {
  love: {
    name: '恋爱版',
    desc: '适合正在恋爱中的情侣，包含日常相处、价值观探索等 30 个问题，帮助你们更了解彼此。'
  },
  pre_marriage: {
    name: '婚前版',
    desc: '适合准备步入婚姻的情侣，包含家庭、财务、未来规划等 46 个问题，帮你们提前对齐期待。'
  },
  marriage: {
    name: '维护版',
    desc: '适合已婚伴侣，包含亲密维护、关系经营等 24 个问题，让感情持续升温。'
  }
};

Page({
  data: {
    stage: 'love',
    stageDesc: '',
    showUnbind: false
  },

  onShow() {
    // 从 couple_rooms 读取当前阶段，而不是从每日题目读取
    api.coupleInfo().then(res => {
      if (res.paired && res.stage) {
        const stage = res.stage;
        this.setData({
          stage: stage,
          stageDesc: STAGE_INFO[stage] ? STAGE_INFO[stage].desc : ''
        });
      }
    }).catch(() => {});
  },

  onStageChange(e) {
    const stage = e.currentTarget.dataset.stage;
    api.updateStage(stage).then(() => {
      this.setData({
        stage: stage,
        stageDesc: STAGE_INFO[stage] ? STAGE_INFO[stage].desc : ''
      });
      wx.showToast({ title: '已切换', icon: 'success' });
    }).catch(e => {
      wx.showToast({ title: e.message, icon: 'none' });
    });
  },

  onUnbind() {
    if (!this.data.showUnbind) {
      this.setData({ showUnbind: true });
      return;
    }
    api.unbind('confirm').then(res => {
      if (res.unbound) {
        wx.showToast({ title: '已解绑' });
        wx.switchTab({ url: '/pages/index/index' });
      } else {
        wx.showToast({ title: '等待对方确认', icon: 'none' });
      }
    });
  },

  onCancelUnbind() {
    this.setData({ showUnbind: false });
  }
});
```

#### 3.4 修改 `miniprogram/pages/profile/profile.wxml`

将整个文件替换为：

```xml
<view class="page">
  <!-- 阶段选择 -->
  <view class="stage-section">
    <text class="label">当前阶段</text>
    <view class="stage-buttons">
      <button class="{{stage === 'love' ? 'active' : ''}}" data-stage="love" bindtap="onStageChange">恋爱版</button>
      <button class="{{stage === 'pre_marriage' ? 'active' : ''}}" data-stage="pre_marriage" bindtap="onStageChange">婚前版</button>
      <button class="{{stage === 'marriage' ? 'active' : ''}}" data-stage="marriage" bindtap="onStageChange">维护版</button>
    </view>
    <text class="stage-desc">{{stageDesc}}</text>
  </view>

  <!-- 解绑 -->
  <view class="danger">
    <button wx:if="{{!showUnbind}}" bindtap="onUnbind" class="unbind-btn">解绑</button>
    <view wx:else class="unbind-confirm">
      <text>确定要解绑吗？</text>
      <view class="confirm-buttons">
        <button bindtap="onUnbind" class="confirm">确定</button>
        <button bindtap="onCancelUnbind">取消</button>
      </view>
    </view>
  </view>
</view>
```

#### 3.5 在 `profile.wxss` 中添加描述文字样式

在文件末尾追加：

```css
.stage-desc {
  display: block;
  margin-top: 16rpx;
  font-size: 26rpx;
  color: #999;
  line-height: 1.5;
  padding: 0 20rpx;
}
```

#### 3.6 如果工程师 agent 的 profile.wxml 结构不同

如果 profile 页面已被工程师 agent 大幅修改（从截图看，界面比原始代码复杂很多，有配对状态卡片、问题难度、每日提醒、L3开关等），则只需做以下核心修改：

1. **在 `profile.js` 中**：将 `onShow` 里的 `api.todayQuestion()` 替换为 `api.coupleInfo()`
2. **在 `onShow` 的回调中**：用 `res.stage` 设置 `stage`，而不是 `q.stage`
3. **在 `onStageChange` 中**：更新成功后同步更新本地 `stage` 和描述文字
4. **添加 `STAGE_INFO` 常量**：用于显示每个阶段的说明文字
5. **在 WXML 中**：在阶段按钮下方添加 `{{stageDesc}}` 显示文字

#### 检查清单
- [ ] 新建 `cloudfunctions/couple-info/` 目录，包含 `index.js` + `package.json`
- [ ] 部署 `couple-info` 云函数
- [ ] `api.js` 中添加 `coupleInfo` 方法
- [ ] `profile.js` 的 `onShow` 改用 `api.coupleInfo()` 读取 stage
- [ ] `profile.js` 添加 `STAGE_INFO` 常量和 `stageDesc` 数据
- [ ] `profile.wxml` 在阶段按钮下方显示描述文字
- [ ] 切换阶段后离开页面再回来，阶段保持不变

---

## 修改后的验证流程

完成以上 3 个 Bug 修复后，按以下流程验证：

### Bug 1 验证
1. 打开小程序，进入新手指南页
2. 点击"开始" → 应跳转到配对页或首页
3. 点击"跳过，直接进入" → 应跳转到首页

### Bug 2 验证
1. 未配对状态下进入配对页
2. 点击"邀请 TA" → 应显示 6 位邀请码，无报错
3. 用另一个账号输入邀请码 → 应配对成功

### Bug 3 验证
1. 在"我的"页面选择"婚前版"
2. 切换到"首页"再切回"我的" → 应仍显示"婚前版"
3. 确认阶段按钮下方有描述文字
4. 选择各阶段时描述文字随之变化

---

## 云函数部署提醒

修改/新建的云函数需要重新部署：

| 云函数 | 操作 |
|--------|------|
| `pair-createInvite` | 右键 → 上传并部署（修改了 cooldown 逻辑） |
| `couple-info` | 右键 → 上传并部署（新建） |

在微信开发者工具中，`cloudfunctions` 目录下右键对应文件夹 →「上传并部署：云端安装依赖」。
