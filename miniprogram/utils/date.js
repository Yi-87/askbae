/**
 * 统一使用 Asia/Shanghai (UTC+8) 时区计算日期
 * 云函数运行在 UTC 环境，必须手动加 8 小时偏移
 */
function getToday() {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return shanghai.toISOString().slice(0, 10);
}

function isNewDay(lastDate) {
  return getToday() !== lastDate;
}

module.exports = { getToday, isNewDay };