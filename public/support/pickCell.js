'use strict';

/* ==================== 功能 ====================
 * 命中格子 —— 一个点，问它落在哪一格里。
 *
 * 怎么用：var cell = pickCell.at({ x: 200, y: 300 }, cells);  // 没命中返回 null
 * 约定：点是像素，cells 每项带 rect（像素）；纯判断，不认识卡牌/银币，
 *       落在边线上算命中（和 hitTest 同一套判断）。
 * ==============================================*/

// 点在哪个格子里
// point - { x, y }，像素
// cells - [ { rect: { x, y, w, h } } ]
function at(point, cells) {
  if (!point || !cells) return null;

  for (var i = 0; i < cells.length; i++) {
    var r = cells[i].rect;

    if (point.x < r.x || point.x > r.x + r.w) continue;
    if (point.y < r.y || point.y > r.y + r.h) continue;

    return cells[i];
  }

  return null;
}

module.exports = {
  at: at,
};
