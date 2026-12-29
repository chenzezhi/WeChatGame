'use strict';

/* ==================== 功能 ====================
 * 篝火图集的帧表 —— 手工切（不用固定网格）。
 *
 * 为什么手工切：篝火精灵图的 json 只给了一个 fire 帧（整张图）。
 * 这张图 478x340 的内容：
 *   火焰 14 帧：5 列 × 3 行，但第 1 行最右那一格不是火焰（是底座小件）
 *   底座小件：石圈 / 火球 / 小火苗（右上角），各自一个矩形
 * ==============================================*/

/* ==================== 怎么调 ====================
 * FLAME：火焰按网格切（列数 / 行数 / 格宽 / 格高），SKIP 里的格号不算火焰
 * EXTRA：不是火焰的小件，自己写矩形（位置不对就改这几个数）
 * 帧名：火1 … 火14 + 石圈 / 火球 / 火苗
 * ==============================================*/

var COL = 5;        // 火焰区横向几格
var ROW = 3;        // 火焰区纵向几格
var CELL_W = 95;    // 每格宽（像素，按原图）
var CELL_H = 113;   // 每格高
var SKIP = [4];     // 第 1 行第 5 格不是火焰

// 底座小件：各自一个矩形（按原图像素）
var EXTRA = [
  { name: '石圈', rect: { x: 355, y: 58, width: 105, height: 58 } },
  { name: '火球', rect: { x: 390, y: 14, width: 45, height: 45 } },
  { name: '火苗', rect: { x: 437, y: 8, width: 38, height: 55 } },
];

var frames = [];
var fireNo = 0;
var r;
var c;
var i;

for (r = 0; r < ROW; r++) {
  for (c = 0; c < COL; c++) {
    if (SKIP.indexOf(r * COL + c) >= 0) continue;

    fireNo++;
    frames.push({
      name: '火' + fireNo,
      rect: { x: c * CELL_W, y: r * CELL_H, width: CELL_W, height: CELL_H },
    });
  }
}

for (i = 0; i < EXTRA.length; i++) frames.push(EXTRA[i]);

module.exports = frames;
