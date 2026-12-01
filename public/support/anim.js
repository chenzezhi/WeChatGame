'use strict';

/* ==================== 功能 ====================
 * 序列帧 —— 一串帧名 + 每秒几帧 + 现在的时间 → 该画哪一帧。
 *
 * 纯函数，不碰平台、不存状态：时间从外面给（传 Date.now() 或累计的毫秒）。
 * 用绝对时间而不是累加，切后台回来也不会漂。
 * ==============================================*/

// 文本 → 帧名数组：逗号分隔，空的和 "-" 丢掉
function list(text) {
  var parts = String(text === undefined || text === null ? '' : text).split(',');
  var out = [];

  for (var i = 0; i < parts.length; i++) {
    var s = parts[i].trim();
    if (!s || s === '-') continue;
    out.push(s);
  }

  return out;
}

// 该画第几帧（循环）
// names - 帧名数组
// fps   - 每秒几帧，<=0 按 8
// now   - 毫秒
// 返回 帧名，数组为空返回 ''
function at(names, fps, now) {
  if (!names || !names.length) return '';

  var f = (fps > 0) ? fps : 8;
  var step = 1000 / f;
  var i = Math.floor(Number(now) / step) % names.length;

  if (!(i >= 0)) i = 0;
  return names[i];
}

// 该画第几帧，但只播一次，播完停在最后一帧
function once(names, fps, now) {
  if (!names || !names.length) return '';

  var f = (fps > 0) ? fps : 8;
  var i = Math.floor(Number(now) / (1000 / f));

  if (i >= names.length) i = names.length - 1;
  if (i < 0) i = 0;
  return names[i];
}

module.exports = {
  list: list,
  at: at,
  once: once,
};
