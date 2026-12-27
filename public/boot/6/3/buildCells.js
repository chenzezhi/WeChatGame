'use strict';

/* ==================== 功能 ====================
 * 棋盘格子 —— 字符图 → 每个格子的矩形（含空位）。
 *
 * 怎么用：var buildCells = require('./buildCells.js'); buildCells.build(row);
 * 约定：编号就是字符图上的位置，行优先，从 1 开始；空位也占一个编号。
 *       字符在 cells 里查不到 → frame 为 null（空位，不画）。
 * ==============================================*/

var layoutGrid = require('../../../support/layout.js');
var toPixels = require('./toPixels.js');

// 算格子
// row - 数据行：layout 每项一行，cells 是 字符 → 帧名，gap 是间距
// 返回 [{ rect, frame }]，行优先，长度 = 行数 × 列数
function build(row) {
  var lines = row.layout;
  var rows = lines.length;
  var cols = 0;
  var r;

  for (r = 0; r < rows; r++) {
    if (lines[r].length > cols) cols = lines[r].length;
  }

  var rects = layoutGrid.grid(toPixels.areaOf(row), rows, cols, row.gap);
  var out = [];

  for (var i = 0; i < rects.length; i++) {
    var line = lines[Math.floor(i / cols)] || '';
    var ch = line.charAt(i % cols);

    out.push({
      rect: toPixels.snap(rects[i]),
      frame: (row.cells && row.cells[ch]) || null,
    });
  }

  return out;
}

module.exports = {
  build: build,
};
