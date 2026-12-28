'use strict';

/* ==================== 功能 ====================
 * 拖动 —— 一块或几块矩形跟着手走，松手回原位（像素坐标）。
 *
 * 怎么用：var d = dragItem.create([rectA, rectB]);
 *         d.start(x, y);  d.move(x, y);  d.end();
 * 约定：x / y 都是像素；不认识卡牌、不认识格子；
 *       松手一律回原位（"吸附到别处"是后面另外接的事）。
 * ==============================================*/

// 造一个拖动
// rects - 要一起动的矩形数组（引用，直接改写它们的 x / y）
function create(rects) {
  var from = null;   // 按下时的状态：手指位置 + 每块原来的 x / y

  // 按下：记下起点
  function start(x, y) {
    var old = [];

    for (var i = 0; i < rects.length; i++) old.push({ x: rects[i].x, y: rects[i].y });

    from = { x: x, y: y, old: old };
  }

  // 拖动：每块 = 原位置 + 手指位移
  function move(x, y) {
    if (!from) return;

    var dx = x - from.x;
    var dy = y - from.y;

    for (var i = 0; i < rects.length; i++) {
      rects[i].x = from.old[i].x + dx;
      rects[i].y = from.old[i].y + dy;
    }
  }

  // 松手：回原位
  function end() {
    if (!from) return;

    for (var i = 0; i < rects.length; i++) {
      rects[i].x = from.old[i].x;
      rects[i].y = from.old[i].y;
    }

    from = null;
  }

  // 正在拖吗
  function active() {
    return !!from;
  }

  return { start: start, move: move, end: end, active: active };
}

module.exports = {
  create: create,
};
