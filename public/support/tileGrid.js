'use strict';

/* ==================== 功能 ====================
 * 平铺网格 —— 给格子大小，算出一块区域里能铺多少格、每格是什么矩形。
 *
 * 只算几何：不认识图、不认识 ctx、不认识层号。
 * 切格子交给 layout.grid：先把区域放大到整格数，再让它等分。
 * ==============================================*/

/* ==================== 用法 ====================
 * var tileGrid = require('./tileGrid.js');
 *
 * tileGrid.fill({ x:0, y:0, w:1080, h:1920 }, 400, 400)
 *   → 15 个矩形（3 列 × 5 行），最后一行/列超出区域
 *
 * tileGrid.fill(area, cellW, cellH, 0.1)   → 带间距
 * ==============================================*/

/* ==================== 约定 ====================
 * 单位无关：传像素出像素，传比例出比例（只做加减乘）
 * 列数 = ceil(区域宽 / 格子宽)，行数同理
 * gap 是每格的比例（0~0.9），原样交给 layout.grid；不传就是 0
 * 区域或格子大小不是正数 → 返回空数组
 * ==============================================*/

var layout = require('./layout.js');

// 平铺：格子大小 → 矩形数组
// area  - 平铺区域 { x, y, w, h }
// cellW - 每格宽
// cellH - 每格高
// gap   - 可选，格子间距占每格的比例
// 返回 { x, y, w, h } 数组，行优先
function fill(area, cellW, cellH, gap) {
  if (!area || !(area.w > 0) || !(area.h > 0)) return [];
  if (!(cellW > 0) || !(cellH > 0)) return [];

  var cols = Math.ceil(area.w / cellW);
  var rows = Math.ceil(area.h / cellH);

  // 放大到整格数：等分切出来每格正好是 cellW × cellH
  var big = { x: area.x, y: area.y, w: cols * cellW, h: rows * cellH };

  return layout.grid(big, rows, cols, gap);
}

module.exports = {
  fill: fill,
};
