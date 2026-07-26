# P0 修复操作指南

> **目标**：修复 8 个阻断级问题，使小程序达到可部署可运行状态。
> **基线目录**：`askbae-mini-project/04_source/`
> **执行顺序**：严格按 Step 1 → Step 8 依次执行，每步完成后运行验证命令确认无误再进入下一步。

---

## P0 问题清单

| # | 问题 | 风险 | 涉及文件数 |
|---|------|------|-----------|
| 1 | `app.json` 缺少 `tabBar`，底部导航不可用 | UI 阻断 | 1 |
| 2 | 前后端时区不一致：前端用本地时间，云函数用 UTC | 每日题目错乱 | 3 |
| 3 | `questions.json` 路径在云函数部署后无效 | 运行时崩溃 | 2 |
| 4 | `.doc()` 查询结果处理错误（用 `.data.length` 判断单文档） | 逻辑错误 | 3 |
| 5 | `question_id` 逻辑ID 与文档 `_id` 混用，`answer-submit`/`reveal`/`history-list` 查不到记录 | 致命 | 6 |
| 6 | 缺少 L3 强确认云函数 `question-ready` | 功能缺失 | 4（新建） |
| 7 | 10 个云函数全部缺少 `package.json` | 部署失败 | 11 |
| 8 | 前端 `index` 页面缺少 L3 ready 事件处理 | 功能缺失 | 3 |

---

## Step 1：添加 tabBar 配置

### 文件：`miniprogram/app.json`

将整个文件替换为以下内容（在 `window` 之后、`usingComponents` 之前插入 `tabBar`）：

```json
{
  "pages": [
    "pages/index/index",
    "pages/answer/answer",
    "pages/pair/pair",
    "pages/history/history",
    "pages/profile/profile"
  ],
  "window": {
    "navigationBarBackgroundColor": "#fbf7f2",
    "navigationBarTextStyle": "black",
    "navigationBarTitleText": "恋爱结婚100问",
    "backgroundColor": "#fbf7f2"
  },
  "tabBar": {
    "color": "#999999",
    "selectedColor": "#e8847f",
    "backgroundColor": "#ffffff",
    "borderStyle": "white",
    "list": [
      {
        "pagePath": "pages/index/index",
        "text": "今日"
      },
      {
        "pagePath": "pages/history/history",
        "text": "历史"
      },
      {
        "pagePath": "pages/profile/profile",
        "text": "我的"
      }
    ]
  },
  "usingComponents": {
    "question-card": "/components/question-card/index",
    "l3-gate": "/components/l3-gate/index",
    "waiting-card": "/components/waiting-card/index"
  }
}
```

> **说明**：MVP 阶段不使用图标（`iconPath`/`selectedIconPath` 可选），仅用文字 tab。`answer` 和 `pair` 页面通过 `navigateTo` 进入，不放在 tabBar 中。

---

## Step 2：统一前后端时区

### 2.1 文件：`miniprogram/utils/date.js`

将整个文件替换为：

```javascript
/**
 * 统一使用 Asia/Shanghai (UTC+8) 时区计算日期
 * 云函数运行在 UTC 环境，必须手动加 8 小时偏移
 */
function getToday() {
  const now = new Date();
  // 转换为 UTC+8
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return shanghai.toISOString().slice(0, 10);
}

function isNewDay(lastDate) {
  return getToday() !== lastDate;
}

module.exports = { getToday, isNewDay };
```

### 2.2 文件：`cloudfunctions/question-today/index.js`

在文件中找到 `getTodayDate` 函数，替换为：

```javascript
function getTodayDate() {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return shanghai.toISOString().slice(0, 10);
}
```

同时找到 `fourteenDaysAgo` 计算行，替换为：

```javascript
const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
```

### 2.3 文件：`cloudfunctions/question-swap/index.js`

同样找到 `getTodayDate` 函数，替换为与 2.2 相同的实现。

---

## Step 3：修复 questions.json 打包路径

云函数部署后，`../../data/questions.json` 路径不可达。需要将 `questions.json` 复制到每个使用它的云函数目录内。

### 3.1 复制文件

执行以下命令（在 `04_source/` 目录下）：

```bash
cp data/questions.json cloudfunctions/question-today/questions.json
cp data/questions.json cloudfunctions/question-swap/questions.json
cp data/questions.json cloudfunctions/question-ready/questions.json
```

> 第三个命令依赖 Step 6 先创建 `question-ready` 目录，若尚未创建则先执行 Step 6 再回来运行此命令。

### 3.2 修改 `cloudfunctions/question-today/index.js`

找到：

```javascript
const questionsData = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../data/questions.json'), 'utf-8')
);
```

替换为：

```javascript
const questionsData = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf-8')
);
```

### 3.3 修改 `cloudfunctions/question-swap/index.js`

找到同样的读取代码，替换为与 3.2 相同的路径。

---

## Step 4：修复 `.doc()` 查询结果处理

WeChat 云数据库 `.doc(id).get()` 返回 `{ data: <单个对象> }`，不是数组。当前代码错误地使用 `.data.length` 和 `.data[0]` 访问。

### 4.1 文件：`cloudfunctions/question-today/index.js`

找到：

```javascript
  const rooms = await db.collection('couple_rooms').doc(coupleId).get();
  if (rooms.data.length === 0) {
    throw new Error('couple room not found');
  }

  const room = rooms.data[0];
```

替换为：

```javascript
  const rooms = await db.collection('couple_rooms').doc(coupleId).get();
  if (!rooms.data) {
    throw new Error('couple room not found');
  }

  const room = rooms.data;
```

### 4.2 文件：`cloudfunctions/question-swap/index.js`

找到：

```javascript
  const rooms = await db.collection('couple_rooms').doc(coupleId).get();
  const stage = rooms.data[0].stage || 'love';
```

替换为：

```javascript
  const rooms = await db.collection('couple_rooms').doc(coupleId).get();
  if (!rooms.data) {
    throw new Error('couple room not found');
  }
  const stage = rooms.data.stage || 'love';
```

### 4.3 文件：`cloudfunctions/couple-unbind/index.js`

找到：

```javascript
  const rooms = await db.collection('couple_rooms').doc(coupleId).get();
  const room = rooms.data[0];
```

替换为：

```javascript
  const rooms = await db.collection('couple_rooms').doc(coupleId).get();
  if (!rooms.data) {
    throw new Error('couple room not found');
  }
  const room = rooms.data;
```

---

## Step 5：修复 `question_id` 与文档 `_id` 混用问题

### 问题根因

- `question-today` 返回的 `question_id` 是逻辑编号（如 `"S-01"`），不是数据库文档 `_id`
- `answer-submit` 和 `answer-reveal` 错误地用 `.doc(question_id)` 查询，传入逻辑编号而非文档 `_id`
- `history-list` 用 `dq._id` 查 answers，但 answers 存的 `question_id` 是逻辑编号，查不到

### 修复方案

引入 `record_id`（即 `daily_questions` 集合的文档 `_id`）作为前后端统一标识。所有回答/揭示操作通过 `record_id` 定位当日题目记录。

### 5.1 修改 `cloudfunctions/question-today/index.js`

#### 5.1a 已有记录的返回（`existing.data.length > 0` 分支）

找到该分支中的 `const result = {` 块，在 `question_id` 下面增加 `record_id` 字段：

```javascript
    const dq = existing.data[0];
    const result = {
      record_id: dq._id,
      question_id: dq.question_id,
      dimension: dq.dimension,
      stage: dq.stage,
      sensitivity: dq.sensitivity,
      status: dq.status
    };
    if (dq.sensitivity === 'L3') {
      result.ready_openids = dq.ready_openids || [];
      if (result.ready_openids.length >= 2) {
        result.text = dq.text;
      }
    } else {
      result.text = dq.text;
    }
    return result;
```

#### 5.1b 新建记录的返回（函数末尾）

找到新建记录后的 `const result = {` 块，同样增加 `record_id`，并修改 L3 分支：

```javascript
  const insertResult = await db.collection('daily_questions').add({ data: dqRecord });

  const result = {
    record_id: insertResult._id,
    question_id: question.id,
    dimension: question.dimension,
    stage: question.stage,
    sensitivity: question.sensitivity,
    status: 'pending'
  };
  if (question.sensitivity === 'L3') {
    result.ready_openids = [];
  } else {
    result.text = question.text;
  }
  return result;
```

#### 5.1c L3 题目也存储 text（用于双方确认后揭示）

找到创建 `dqRecord` 时跳过 text 的逻辑：

```javascript
  if (question.sensitivity !== 'L3') {
    dqRecord.text = question.text;
  }
```

替换为（始终存储 text，但仅在双方 ready 后返回）：

```javascript
  dqRecord.text = question.text;
```

### 5.2 修改 `cloudfunctions/question-swap/index.js`

找到函数末尾的 `const result = {` 块，增加 `record_id`：

```javascript
  const result = {
    record_id: current._id,
    question_id: newQuestion.id,
    dimension: newQuestion.dimension,
    stage: newQuestion.stage,
    sensitivity: newQuestion.sensitivity,
    status: 'pending'
  };
  if (newQuestion.sensitivity === 'L3') {
    result.ready_openids = [];
  } else {
    result.text = newQuestion.text;
  }
  return result;
```

### 5.3 修改 `cloudfunctions/answer-submit/index.js`

将整个文件替换为：

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id, content } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!content || !content.trim()) {
    throw new Error('content required');
  }

  if (!record_id) {
    throw new Error('record_id required');
  }

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('not paired');
  }

  const dqs = await db.collection('daily_questions').doc(record_id).get();
  if (!dqs.data) {
    throw new Error('question not found');
  }

  // L3 题目必须双方都确认 ready 后才能回答
  if (dqs.data.sensitivity === 'L3') {
    const readyOpenids = dqs.data.ready_openids || [];
    if (readyOpenids.length < 2) {
      throw new Error('L3 question not ready');
    }
  }

  const existing = await db.collection('answers')
    .where({ dq_id: record_id, user_openid: OPENID })
    .get();
  if (existing.data.length > 0) {
    throw new Error('already answered');
  }

  await db.collection('answers').add({
    data: {
      dq_id: record_id,
      question_id: dqs.data.question_id,
      user_openid: OPENID,
      content: content.trim(),
      submitted_at: new Date().toISOString()
    }
  });

  const allAnswers = await db.collection('answers')
    .where({ dq_id: record_id })
    .get();

  if (allAnswers.data.length >= 2) {
    await db.collection('daily_questions').doc(record_id).update({
      data: { status: 'revealed' }
    });
    return { status: 'revealed' };
  }

  await db.collection('daily_questions').doc(record_id).update({
    data: { status: 'half_answered' }
  });
  return { status: 'waiting' };
};
```

> **关键变更**：参数从 `question_id` 改为 `record_id`；answers 集合中用 `dq_id` 字段存储 daily_questions 文档 `_id`。

### 5.4 修改 `cloudfunctions/answer-reveal/index.js`

将整个文件替换为：

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!record_id) {
    throw new Error('record_id required');
  }

  const dqs = await db.collection('daily_questions').doc(record_id).get();
  if (!dqs.data) {
    throw new Error('question not found');
  }

  const dq = dqs.data;
  const isL3 = dq.sensitivity === 'L3';

  if (dq.status !== 'revealed') {
    return { status: 'waiting' };
  }

  const answers = await db.collection('answers')
    .where({ dq_id: record_id })
    .get();

  const myAnswer = answers.data.find(a => a.user_openid === OPENID);
  const partnerAnswer = answers.data.find(a => a.user_openid !== OPENID);

  return {
    status: 'revealed',
    record_id: record_id,
    question_id: dq.question_id,
    text: dq.text,
    dimension: dq.dimension,
    sensitivity: dq.sensitivity,
    my_answer: myAnswer ? { content: myAnswer.content } : null,
    partner_answer: partnerAnswer
      ? { content: isL3 ? '（已私密保留）' : partnerAnswer.content }
      : null
  };
};
```

### 5.5 修改 `cloudfunctions/history-list/index.js`

将 `question_id: dq._id` 改为 `dq_id: dq._id`：

找到：

```javascript
    const answers = await db.collection('answers')
      .where({ question_id: dq._id })
      .get();
```

替换为：

```javascript
    const answers = await db.collection('answers')
      .where({ dq_id: dq._id })
      .get();
```

### 5.6 修改前端 `miniprogram/utils/api.js`

将整个文件替换为：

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
  updateStage: (stage) => callFn('couple-updateStage', { stage }),
  unbind: (action) => callFn('couple-unbind', { action })
};
```

### 5.7 修改前端 `miniprogram/pages/index/index.js`

找到 `onStartAnswer` 方法：

```javascript
  onStartAnswer() {
    wx.navigateTo({ url: `/pages/answer/answer?questionId=${this.data.question.question_id}` });
  },
```

替换为：

```javascript
  onStartAnswer() {
    wx.navigateTo({ url: `/pages/answer/answer?recordId=${this.data.question.record_id}` });
  },
```

### 5.8 修改前端 `miniprogram/pages/answer/answer.js`

找到 `onSubmit` 方法中的调用：

```javascript
      const result = await api.submitAnswer(this.options.questionId, content);
```

替换为：

```javascript
      const result = await api.submitAnswer(this.options.recordId, content);
```

---

## Step 6：新建 L3 强确认云函数 `question-ready`

### 6.1 创建目录

```bash
mkdir -p cloudfunctions/question-ready
```

### 6.2 创建 `cloudfunctions/question-ready/index.js`

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { record_id } = event;
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();

  if (!record_id) {
    throw new Error('record_id required');
  }

  const dqs = await db.collection('daily_questions').doc(record_id).get();
  if (!dqs.data) {
    throw new Error('question not found');
  }

  if (dqs.data.sensitivity !== 'L3') {
    throw new Error('not L3 question');
  }

  const readyOpenids = dqs.data.ready_openids || [];
  if (!readyOpenids.includes(OPENID)) {
    readyOpenids.push(OPENID);
    await db.collection('daily_questions').doc(record_id).update({
      data: { ready_openids: readyOpenids }
    });
  }

  const bothReady = readyOpenids.length >= 2;

  return {
    ready_openids: readyOpenids,
    both_ready: bothReady,
    text: bothReady ? dqs.data.text : null
  };
};
```

### 6.3 创建 `cloudfunctions/question-ready/package.json`

```json
{
  "name": "question-ready",
  "version": "1.0.0",
  "description": "L3 强确认：双方都准备好后揭示题目",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

### 6.4 复制 questions.json（如 Step 3.1 未执行）

```bash
cp data/questions.json cloudfunctions/question-ready/questions.json
```

> `question-ready` 本身不需要读取 questions.json（text 已存在 daily_questions 记录中），此步可跳过。

### 6.5 修改前端 `miniprogram/components/l3-gate/index.js`

将整个文件替换为：

```javascript
Component({
  properties: {
    recordId: String,
    readyOpenids: Array
  },
  data: {
    myReady: false
  },
  methods: {
    async onReady() {
      const api = require('../../utils/api');
      try {
        const res = await api.readyQuestion(this.properties.recordId);
        this.setData({ myReady: true });
        this.triggerEvent('ready', { ready_openids: res.ready_openids, both_ready: res.both_ready });
        if (res.both_ready && res.text) {
          this.triggerEvent('reveal', { text: res.text });
        }
      } catch (e) {
        wx.showToast({ title: e.message, icon: 'none' });
      }
    }
  }
});
```

### 6.6 修改前端 `miniprogram/components/l3-gate/index.wxml`

将整个文件替换为：

```xml
<view class="gate">
  <view class="icon">
    <text>🔒</text>
  </view>
  <text class="title">今天的问题涉及更深层的交流</text>
  <text class="desc">双方都确认准备好后，才能看到题目</text>
  <view class="status">
    <text>你：{{myReady ? '已准备' : '未准备'}}</text>
    <text>TA：{{readyOpenids.length >= 2 ? '已准备' : '未准备'}}</text>
  </view>
  <button wx:if="{{!myReady}}" bindtap="onReady">我准备好了</button>
  <view wx:else class="waiting-text">
    <text>等待对方确认...</text>
  </view>
</view>
```

> 属性名从 `questionId` 改为 `recordId`。

### 6.7 修改前端 `miniprogram/pages/index/index.wxml`

找到第 10 行的 `l3-gate` 组件：

```xml
    <l3-gate questionId="{{question.question_id}}" readyOpenids="{{readyOpenids}}" bind:ready="onL3Ready" />
```

替换为（属性名改为 kebab-case，事件名统一为 `onReady` + 新增 `onReveal`）：

```xml
    <l3-gate record-id="{{question.record_id}}" ready-openids="{{readyOpenids}}" bind:ready="onReady" bind:reveal="onReveal" />
```

### 6.8 修改前端 `miniprogram/pages/index/index.js`

> 当前 `index.js` 中 wxml 绑定的 `onL3Ready` 方法不存在（这也是 P0 bug 之一）。需新增 `onReady` 和 `onReveal` 两个方法。

在 `onSwap` 方法之后、`onGoPair` 方法之前，添加以下两个方法：

```javascript
  onReady(e) {
    if (e.detail.ready_openids) {
      this.setData({ readyOpenids: e.detail.ready_openids });
    }
  },
  onReveal(e) {
    this.setData({
      question: { ...this.data.question, text: e.detail.text },
      status: 'pending'
    });
  },
```

---

## Step 7：为所有云函数添加 `package.json`

以下 11 个云函数目录各需要一个 `package.json` 文件。每个文件内容结构相同，仅 `name` 字段不同。

### 模板

```json
{
  "name": "<函数名>",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

### 需要创建的文件列表

| 目录 | name 值 |
|------|---------|
| `cloudfunctions/auth-login/` | `auth-login` |
| `cloudfunctions/pair-createInvite/` | `pair-createInvite` |
| `cloudfunctions/pair-join/` | `pair-join` |
| `cloudfunctions/question-today/` | `question-today` |
| `cloudfunctions/question-swap/` | `question-swap` |
| `cloudfunctions/question-ready/` | `question-ready`（已在 Step 6.3 创建） |
| `cloudfunctions/answer-submit/` | `answer-submit` |
| `cloudfunctions/answer-reveal/` | `answer-reveal` |
| `cloudfunctions/history-list/` | `history-list` |
| `cloudfunctions/couple-updateStage/` | `couple-updateStage` |
| `cloudfunctions/couple-unbind/` | `couple-unbind` |

### 批量创建命令

在 `04_source/` 目录下执行：

```bash
for fn in auth-login pair-createInvite pair-join question-today question-swap answer-submit answer-reveal history-list couple-updateStage couple-unbind; do
  cat > "cloudfunctions/$fn/package.json" << EOF
{
  "name": "$fn",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
EOF
done
```

---

## Step 8：更新 `project.config.json` 注册新云函数

### 文件：`project.config.json`

检查文件中是否有 `cloudfunctionRoot` 字段（已有，值为 `"cloudfunctions/"`）。无需修改此文件，新的 `question-ready` 目录会被微信开发者工具自动识别。

> 在微信开发者工具中，右键 `cloudfunctions/question-ready` 文件夹 → 「上传并部署：云端安装依赖」即可。

---

## 验证清单

完成所有步骤后，按以下清单逐项验证：

### 8.1 文件结构验证

```bash
# 确认每个云函数目录都有 index.js + package.json
for fn in auth-login pair-createInvite pair-join question-today question-swap question-ready answer-submit answer-reveal history-list couple-updateStage couple-unbind; do
  echo "--- $fn ---"
  ls cloudfunctions/$fn/
done

# 确认 questions.json 已复制
ls cloudfunctions/question-today/questions.json
ls cloudfunctions/question-swap/questions.json
```

### 8.2 代码一致性验证

```bash
# 确认不再有旧的 ../../data/questions.json 路径
grep -r "../../data/questions.json" cloudfunctions/ && echo "FAIL: 旧路径未清除" || echo "PASS"

# 确认不再有 .data.length === 0 用于 .doc() 查询
grep -r "rooms.data.length" cloudfunctions/ && echo "FAIL: doc查询结果处理未修复" || echo "PASS"

# 确认 answer-submit 不再使用 question_id 作为 doc 参数
grep "doc(question_id)" cloudfunctions/answer-submit/index.js && echo "FAIL" || echo "PASS"

# 确认前端 api.js 使用 record_id
grep "record_id" miniprogram/utils/api.js && echo "PASS" || echo "FAIL"
```

### 8.3 运行测试

```bash
cd 04_source/
npm test
```

> 现有测试用例基于旧字段名，需同步更新。如测试失败，检查 `tests/cloudfunctions/` 下的测试文件，将 `question_id` 参数改为 `record_id`，answers 查询字段改为 `dq_id`。

### 8.4 微信开发者工具验证

1. 打开微信开发者工具，导入 `04_source/` 目录
2. 确认底部出现 3 个 tab（今日 / 历史 / 我的）
3. 在云开发控制台确认 `question-ready` 云函数已部署
4. 调用 `question-today`，确认返回结果包含 `record_id` 字段
5. 测试 L3 题目流程：确认 → 双方 ready → 显示题目 → 回答 → 揭示

---

## 附：数据库集合字段变更说明

### `daily_questions` 集合

| 字段 | 变更 | 说明 |
|------|------|------|
| `text` | **始终存储** | 之前 L3 题目不存 text，现在所有题目都存，L3 仅在双方 ready 后返回 |
| `record_id` | **新增返回** | 前端通过此字段定位记录，替代逻辑 `question_id` |

### `answers` 集合

| 字段 | 变更 | 说明 |
|------|------|------|
| `dq_id` | **新增** | `daily_questions` 的文档 `_id`，替代之前用逻辑 `question_id` 关联的方式 |
| `question_id` | **保留** | 仍存储逻辑编号（如 `S-01`），仅用于展示，不用于查询关联 |

---

## 执行顺序总结

```
Step 1 (tabBar)          — 独立，可先做
Step 2 (时区)             — 独立
Step 3 (questions.json)   — 依赖 Step 6 先建目录
Step 4 (doc结果处理)       — 独立
Step 5 (record_id重构)    — 核心变更，前后端联动
Step 6 (L3云函数)          — 新建文件
Step 7 (package.json)     — 独立，可最后做
Step 8 (验证)             — 全部完成后执行
```

**推荐执行顺序**：1 → 2 → 4 → 6 → 3 → 5 → 7 → 8
