'use strict';

/* ==================== 功能 ====================
 * 新链入口（临时）—— 只调"这次做完的工具"，别的什么都不碰。
 *
 * 屏幕要保持干净：清成深灰底 + 只画 dev/data.js 里那三样。
 * 第 1 层（drawFrame）就靠这一屏验证。
 * ==============================================*/

/* ==================== 约定 ====================
 * 复用框架层两步：2 统一坐标、3 建舞台（这两步永不改）
 * 不用 config/objects、不用 public/support 里的任何业务件
 * 尺寸算法先手写：只写宽时，高按帧的比例补（第 4 层会移进 place）
 * ==============================================*/

var screen = require('../boot/2/setCoordinateBase.js');
require('../boot/3/createStage.js');

var runtime = require('../support/runtime.js');
var drawFrame = require('../support/drawFrame.js').drawFrame;
var debugData = require('../../dev/data.js');

// 第 3 步已经把画布和 ctx 登记好了，这里取出来用
var ctx = runtime.get('ctx');

// 底色：深灰，能看清红块和图集帧的边
var BACKGROUND = '#1b1b1f';

// 图对象：第 3 层（assets）做完之前，这里自己加载
var atlasImage = null;

// 比例 → 像素
// ratio       - 0~1
// axisIsY     - true 表示按屏幕高算
function toPixel(ratio, axisIsY) {
  return ratio * (axisIsY ? screen.screenH : screen.screenW);
}

// 只写宽时，按帧的比例补高
// item - 数据项
// widthPx - 已经算好的像素宽
function heightOf(item, widthPx) {
  // 写死了高：直接用
  if (item.高 !== undefined) return toPixel(item.高, true);

  // 没写高：拿帧的宽高比补
  var frame = debugData.帧[item.帧];
  if (!frame || !(frame.w > 0)) return widthPx;

  return widthPx * (frame.h / frame.w);
}

// 画一个数据项
// item - 数据项
function paintItem(item) {
  // 左上角 + 宽
  var x = toPixel(item.横坐标, false);
  var y = toPixel(item.纵坐标, true);
  var w = toPixel(item.宽, false);

  // 纯色矩形
  if (item.色) {
    ctx.fillStyle = item.色;
    ctx.fillRect(x, y, w, toPixel(item.高, true));
    return;
  }

  // 图集帧：图 + 帧表 + 目标矩形，交给第 1 层
  var asset = { img: atlasImage, frames: debugData.帧 };
  drawFrame(ctx, asset, item.帧, { x: x, y: y, w: w, h: heightOf(item, w) });
}

// 画一帧画面
function draw() {
  // 清屏：物理像素整块擦掉，再复位到逻辑坐标
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, screen.canvasW, screen.canvasH);
  ctx.restore();

  // 每帧都把三样重画一遍：数据改了下一帧就生效
  for (var i = 0; i < debugData.项目.length; i++) {
    paintItem(debugData.项目[i]);
  }

  requestAnimationFrame(draw);
}

// 启动：先加载图，加载完再开画
function start() {
  atlasImage = wx.createImage();

  atlasImage.onload = function () {
    console.log('[dev] 图集就绪，开始画 ' + debugData.项目.length + ' 项');
    draw();
  };

  atlasImage.onerror = function () {
    console.error('[dev] 图集加载失败：' + debugData.图片路径);
  };

  atlasImage.src = debugData.图片路径;
}

module.exports = { start: start };
