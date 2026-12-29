'use strict';

/* ==================== 功能 ====================
 * 篝火图集的帧表 —— 手工按网格切。
 *
 * 为什么手工切：篝火精灵图的 json 只给了一个 fire 帧（整张图），
 * 直接用会把整张 sheet 拉显示出来。这张图是 5 列 × 3 行：
 *   第 1 行：4 个火焰 + 最右一格是「石圈」（底座的一部分）
 *   第 2 行：5 个火焰
 *   第 3 行：5 个火焰
 * 火焰帧名 火1 … 火14（行优先）；石圈那一格单独叫 石圈。
 * ==============================================*/

/* ==================== 怎么调 ====================
 * 图是 478x340。下面四个数就是切图参数：
 *   列数 / 行数 / 单元格宽 / 单元格高
 * 显示位置或大小不对，先改 CELL_W / CELL_H，再改 COL / ROW
 * EXTRA 里写「不当作火焰的格子 → 它自己的帧名」（行优先序号，从 0 开始算）
 * ==============================================*/

var COL = 5;        // 横向几格
var ROW = 3;        // 纵向几格
var CELL_W = 95;    // 每格宽（像素，按原图）
var CELL_H = 113;   // 每格高

// 不是火焰的格子：第 1 行第 5 格是石圈
var EXTRA = { 4: '石圈' };

var frames = [];
var fireNo = 0;     // 火焰编号（石圈不占号）
var r;
var c;

for (r = 0; r < ROW; r++) {
  for (c = 0; c < COL; c++) {
    var idx = r * COL + c;
    var rect = { x: c * CELL_W, y: r * CELL_H, width: CELL_W, height: CELL_H };

    // 特殊格子用自己的名字；其余按顺序排 火1、火2…
    if (EXTRA[idx]) {
      frames.push({ name: EXTRA[idx], rect: rect });
      continue;
    }

    fireNo++;
    frames.push({ name: '火' + fireNo, rect: rect });
  }
}

module.exports = frames;
