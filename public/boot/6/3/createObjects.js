'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据算出矩形，登记进渲染队列，交出场景对象。
 *
 * 怎么用：assets 就绪后 require 一次；场景登记在 runtime 的 'scene'，形状 { update(dt) }。
 * 约定：坐标一律写屏幕比例，换像素在这里做一次；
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
// 取整：小数像素会让 drawImage 抗锯齿，格与格之间露出 1px 缝
function areaOf(row) {
  return {
    x: Math.round(row.x * screen.screenW),
    y: Math.round(row.y * screen.screenH),
    w: Math.round(row.w * screen.screenW),
    h: Math.round(row.h * screen.screenH),
  };
}

// 图片缩放后的尺寸（像素）
// row - 数据行，imgW 对屏宽、imgH 对屏高；两边都不写就用原图像素
// img - 原图，拿原始宽高补没写的那一边
// 取整同 areaOf：格子尺寸是小数时，平铺出来会有 1px 缝
function imageSize(row, img) {
  var w = row.imgW ? row.imgW * screen.screenW : NaN;
  var h = row.imgH ? row.imgH * screen.screenH : NaN;

  if (isNaN(w) && isNaN(h)) return { w: img.width, h: img.height };
  if (isNaN(w)) w = h * img.width / img.height;
  if (isNaN(h)) h = w * img.height / img.width;

  return { w: Math.round(w), h: Math.round(h) };
}

// 把矩形的四条边吸到物理像素上
// 逻辑像素取整还不够：dpr 是 2.75 这种时，98 逻辑 = 269.5 物理，
// 落在半个像素上会拗锯齿，格子之间露出发丝缝
// rect - 像素矩形；返回吸过的矩形
function snap(rect) {
  var d = screen.dpr;
  var x1 = Math.round(rect.x * d);
  var y1 = Math.round(rect.y * d);
  var x2 = Math.round((rect.x + rect.w) * d);
  var y2 = Math.round((rect.y + rect.h) * d);

  return { x: x1 / d, y: y1 / d, w: (x2 - x1) / d, h: (y2 - y1) / d };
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

  var size = imageSize(row, asset.img);
  var rects = tileGrid.fill(areaOf(row), size.w, size.h);

  // 每格吸到设备像素：相邻两格共享同一条边，不留缝
  for (var k = 0; k < rects.length; k++) rects[k] = snap(rects[k]);

  queue.add({ layer: queue.LAYER.bg, draw: makeDraw(asset, rects) });

  console.log('[scene] ' + row.name + ' ' + rects.length + ' cells, ' +
    Math.round(size.w) + 'x' + Math.round(size.h));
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
