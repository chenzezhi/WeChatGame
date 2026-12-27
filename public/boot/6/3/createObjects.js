'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据算出矩形，登记进渲染队列，交出场景对象。
 *
 * 怎么用：assets 就绪后 require 一次；场景登记在 runtime 的 'scene'，形状 { update(dt) }。
 * 约定：坐标一律写屏幕比例，换像素在 toPixels 里做；
 *       铺法由 tileGrid / layout 算，画只走出口工具（drawFrame）。
 *       行里写了 layout 就是字符图（棋盘），没写就是平铺（背景）。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var tileGrid = require('../../../support/tileGrid.js');
var layoutGrid = require('../../../support/layout.js');
var drawFrame = require('../../../support/drawFrame.js').drawFrame;
var toPixels = require('./toPixels.js');

var data = runtime.get('data');
var assets = runtime.get('assets');

if (!data) throw new Error('[scene] no data: readData did not run');
if (!assets) throw new Error('[scene] no assets: createAssets did not run');

// 一项的 draw：一组 { rect, frame } → 逐个画
// asset - { img, frames }；list - [{ rect, frame }]
function makeDraw(asset, list) {
  return function (ctx) {
    for (var i = 0; i < list.length; i++) {
      drawFrame(ctx, asset, list[i].frame, list[i].rect);
    }
  };
}

// 棋盘：字符图 → 行列 → 等分格子 → 每格按字符查帧名
// row - 数据行；layout 每项一行，cells 是 字符 → 帧名
// 返回 [{ rect, frame }]，字符在 cells 里查不到的格子不进去（空位）
function boardCells(row) {
  var rows = row.layout.length;
  var cols = 0;
  var r;

  for (r = 0; r < rows; r++) {
    if (row.layout[r].length > cols) cols = row.layout[r].length;
  }

  var rects = layoutGrid.grid(toPixels.areaOf(row), rows, cols, row.gap);
  var out = [];

  for (var i = 0; i < rects.length; i++) {
    var line = row.layout[Math.floor(i / cols)] || '';
    var frame = row.cells ? row.cells[line.charAt(i % cols)] : null;

    if (!frame) continue;

    out.push({ rect: toPixels.snap(rects[i]), frame: frame });
  }

  return out;
}

// 按行登记项：一行数据 → 队列里一项
for (var i = 0; i < data.rows.length; i++) {
  var row = data.rows[i];

  if (!row.image) continue;

  // 区域必须写全四个数，缺了就说清是谁缺
  if (row.x === undefined || row.y === undefined || row.w === undefined || row.h === undefined) {
    throw new Error('[scene] ' + row.name + ' missing x / y / w / h');
  }

  var asset = assets[row.image];
  if (!asset) {
    console.error('[scene] image not loaded: ' + row.image);
    continue;
  }

  var list;

  if (row.layout) {
    // 棋盘：字符图等分
    list = boardCells(row);
    queue.add({ layer: queue.LAYER.board, draw: makeDraw(asset, list) });
  } else {
    // 平铺：图片尺寸 → 铺满区域
    var size = toPixels.imageSize(row, asset.img);
    var rects = tileGrid.fill(toPixels.areaOf(row), size.w, size.h);
    var frame = row.frame || 'default';

    list = [];
    for (var k = 0; k < rects.length; k++) {
      list.push({ rect: toPixels.snap(rects[k]), frame: frame });
    }

    queue.add({ layer: queue.LAYER.bg, draw: makeDraw(asset, list) });
  }

  console.log('[scene] ' + row.name + ' ' + list.length + ' rects');
}

// 屏幕日志的绘制（队列 log 层）
require('./addLog.js');

// 场景对象：对外只给 update，第 7 步每帧调它
runtime.set('scene', {
  update: function () {},
});
