const cloud = require('wx-server-sdk');
const path = require('path');
const fs = require('fs');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const questionsData = JSON.parse(
  fs.readFileSync(path.join(__dirname, './questions.json'), 'utf-8')
);

function getTodayDate() {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return shanghai.toISOString().slice(0, 10);
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const db = cloud.database();
  const today = getTodayDate();

  const users = await db.collection('users').where({ openid: OPENID }).get();
  if (users.data.length === 0 || !users.data[0].couple_id) {
    throw new Error('你还没有配对');
  }

  const coupleId = users.data[0].couple_id;
  let stage;
  try {
    const rooms = await db.collection('couple_rooms').doc(coupleId).get();
    stage = rooms.data.stage || 'love';
  } catch (e) {
    throw new Error('配对关系不存在');
  }

  const existing = await db.collection('daily_questions')
    .where({ couple_id: coupleId, date: today })
    .get();

  if (existing.data.length === 0) {
    throw new Error('今天还没有题目');
  }

  const current = existing.data[0];
  const swapCount = current.swap_count || 0;
  if (swapCount >= 1) {
    throw new Error('换题次数已用完');
  }

  const answers = await db.collection('answers')
    .where({ dq_id: current._id })
    .get();
  if (answers.data.length > 0) {
    throw new Error('已回答，不能换题');
  }

  const pool = questionsData.questions.filter(q =>
    q.stage === stage && q.id !== current.question_id
  );
  if (pool.length === 0) {
    throw new Error('今天还没有题目');
  }

  const newQuestion = pool[Math.floor(Math.random() * pool.length)];
  const updateData = {
    question_id: newQuestion.id,
    dimension: newQuestion.dimension,
    sensitivity: newQuestion.sensitivity,
    status: 'pending',
    ready_openids: [],
    text: newQuestion.text,
    swap_count: current.swap_count + 1
  };

  await db.collection('daily_questions').doc(current._id).update({ data: updateData });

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
};