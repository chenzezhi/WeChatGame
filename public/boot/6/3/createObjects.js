'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据算出矩形，登记进渲染队列，交出场景对象。
 *
 * 怎么用：assets 就绪后 require 一次；场景登记在 runtime 的 'scene'，形状 { update(dt) }。
 * 约定：位置一律写屏幕比例，换像素在这里做一次；
 *       怎么铺由 tileGrid 算，画只走出口工具（drawFrame）。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var tileGrid = require('../../../support/tileGrid.js');
var screen = require('../../2/setCoordinateBase.js');
var screenLog = require('../../1/enableScreenLog.js');
var drawFrame = require('../../../support/drawFrame.js').drawFrame;

var data = runtime.get('data');
var assets = runtime.get('assets');

if (!data) throw new Error('[scene] no data: readData did not run');
if (!assets) throw new Error('[scene] no assets: createAssets did not run');

// 一项的 draw：矩形数组 → 每个矩形画一次图
// asset - { img, frames }；rects - 矩形数组，像素
function makeDraw(asset, rects) {
  return function (ctx) {
    for (var i = 0; i < rects.length; i++) {
      drawFrame(ctx, asset, 'default', rects[i]);
    }
  };
}

// 平铺区域：数据里的比例 → 像素矩形
// row - 数据行，必须有 x / y / w / h
function areaOf(row) {
  return {
    x: row.x * screen.screenW,
    y: row.y * screen.screenH,
    w: row.w * screen.screenW,
    h: row.h * screen.screenH,
  };
}

// 报名：数据里写了 image 的行，一行一项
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

  // 每格宽：写了 cell 就按屏宽缩放，没写就用原图像素宽；每格高按原图比例
  var cellW = row.cell ? row.cell * screen.screenW : asset.img.width;
  var cellH = cellW * asset.img.height / asset.img.width;

  var rects = tileGrid.fill(areaOf(row), cellW, cellH, row.gap);

  queue.add({ layer: queue.LAYER.bg, draw: makeDraw(asset, rects) });

  console.log('[scene] ' + row.name + ' ' + rects.length + ' cells, ' +
    Math.round(cellW) + 'x' + Math.round(cellH));
}

/* ==================== 屏幕日志 ====================
 * 画的那一段沿用旧实现，一个字没改；关掉就把下面那一项注释掉。
 * ==============================================*/

// 日志层的排版参数
var LOG_LINE_H = 14;   // 行高，单位逻辑像素
var LOG_PAD = 6;       // 底条内边距
var LOG_MAX = 8;       // 最多显示几行，超了丢最早的

// 画屏幕日志：贴在最上面一层
// ctx - 2D 上下文
function drawLog(ctx) {
  var lines = screenLog.lines;
  if (!lines.length) return;

  var start = Math.max(0, lines.length - LOG_MAX);
  var count = lines.length - start;
  var w = screen.screenW;

  ctx.save();

  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, w, count * LOG_LINE_H + LOG_PAD * 2);

  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  for (var i = start; i < lines.length; i++) {
    ctx.fillStyle = lines[i].isError ? '#ff8080' : '#7bd88f';
    ctx.fillText(lines[i].text.slice(0, 60), LOG_PAD, LOG_PAD + (i - start) * LOG_LINE_H);
  }

  ctx.restore();
}

// 报名：日志层，永远最上（注释掉这一项就是关掉屏幕日志）
queue.add({ layer: queue.LAYER.log, draw: drawLog });

// 场景对象：对外只给 update，第 7 步每帧调它
runtime.set('scene', {
  update: function () {},
});
