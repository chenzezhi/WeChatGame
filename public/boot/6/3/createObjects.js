'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据算出像素矩形，登记进渲染队列，交出场景对象。
 *
 * 怎么用：assets 就绪后 require 一次；场景登记在 runtime 的 'scene'，形状 { update(dt) }。
 * 约定：位置一律写屏幕比例，换像素只在 place 里做一次；
 *       画只走出口工具（drawFrame），这里不出现 ctx.drawImage。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var place = require('../../../support/place.js');
var tables = require('../../../support/tables.js');
var screen = require('../../2/setCoordinateBase.js');
var screenLog = require('../../1/enableScreenLog.js');
var drawFrame = require('../../../support/drawFrame.js').drawFrame;

var data = runtime.get('data');
var assets = runtime.get('assets');

if (!data) throw new Error('[scene] no data: readData did not run');
if (!assets) throw new Error('[scene] no assets: createAssets did not run');

// 原图尺寸：只写一边尺寸时，另一边按它补
// row - 数据行
// 返回 { w, h } 原图像素尺寸；图没载进来返回 null
function aspectOf(row) {
  var asset = assets[row.image];
  if (!asset) return null;
  return { w: asset.img.width, h: asset.img.height };
}

// 算矩形：比例 → 像素，键名从表来，工具里不写死
place.build(tables.get('布局'), data.rows, aspectOf);

// 一项的 draw：图 + 矩形，画多大多小都由矩形决定
// asset - { img, frames }；rect - 像素矩形
function makeDraw(asset, rect) {
  return function (ctx) {
    drawFrame(ctx, asset, 'default', rect);
  };
}

// 报名：数据里写了 image 的行，一行一项，画在底图层
for (var i = 0; i < data.rows.length; i++) {
  var row = data.rows[i];

  if (!row.image) continue;

  var asset = assets[row.image];
  if (!asset) {
    console.error('[scene] image not loaded: ' + row.image);
    continue;
  }

  if (!row.rect) continue;   // 位置算不出来：place 已经报过错

  queue.add({ 层: queue.LAYER.bg, draw: makeDraw(asset, row.rect) });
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
queue.add({ 层: queue.LAYER.log, draw: drawLog });

// 场景对象：对外只给 update，第 7 步每帧调它
runtime.set('scene', {
  update: function () {},
});
