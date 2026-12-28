'use strict';

/* ==================== 功能 ====================
 * 落点 —— 格子 → 脚踩的那个点（格心再往下挪一点）。
 *
 * 怎么用：var p = footPoint.of(cell.rect, row.drop);  → { x, y }
 * 约定：drop 是相对屏高的下移量；不写就是 0，点就是格心。
 *       站格子的（人物）和走格子的（走动）都用这一个点，不再各自算一遍。
 * ==============================================*/

var ratioToPx = require('../../../support/ratioToPx.js');

// 算落点
// rect - 格子矩形（像素）
// drop - 往下挪多少，相对屏高；可省
// 返回 { x, y } 像素
function of(rect, drop) {
  return {
    x: rect.x + rect.w / 2,
    y: rect.y + rect.h / 2 + (drop ? ratioToPx.px(drop, 'y') : 0),
  };
}

module.exports = {
  of: of,
};
