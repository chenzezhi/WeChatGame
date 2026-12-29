'use strict';

/* ==================== 功能 ====================
 * 屏幕日志的绘制 —— 把第 1 步收集的日志画到画布上（队列 log 层，永远最上）。
 *
 * 怎么用：public/boot/6/3/createObjects.js 末尾 require 一次。
 * 约定：画法沿用旧实现；关掉屏幕日志就把文件最后一行的 queue.add 注释掉。
 * ==============================================*/

var queue = require('../../../support/renderQueue.js');
var screen = require('../../2/setCoordinateBase.js');
var screenLog = require('../../1/enableScreenLog.js');

// 屏幕日志开关：true 显示在屏幕上 / false 只在控制台
var ON = true;

// 日志层的排版参数
var LOG_LINE_H = 14;   // 行高，单位逻辑像素
var LOG_PAD = 6;       // 底条内边距
var LOG_MAX = 8;       // 最多显示几行，超了丢最早的

// 长行折行：一行最多 CHARS 个字，超了折到下一行（不截断）
// CHARS - 每行字数（11px monospace 在手机上大约这么多）
var CHARS = 60;

function wrap(lines) {
  var out = [];

  for (var i = 0; i < lines.length; i++) {
    var text = lines[i].text;

    for (var p = 0; p < text.length; p += CHARS) {
      out.push({ text: text.slice(p, p + CHARS), isError: lines[i].isError });
    }
  }

  return out;
}

// 画屏幕日志：贴在最上面一层
// ctx - 2D 上下文
function drawLog(ctx) {
  if (!screenLog.lines.length) return;

  var lines = wrap(screenLog.lines);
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
    ctx.fillText(lines[i].text, LOG_PAD, LOG_PAD + (i - start) * LOG_LINE_H);
  }

  ctx.restore();
}

// 报名：日志层，永远最上（开关是上面的 ON）
if (ON) queue.add({ layer: queue.LAYER.log, draw: drawLog });
