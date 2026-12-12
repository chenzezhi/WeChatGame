'use strict';

/* ==================== 功能 ====================
 * 新链入口（临时）—— 只调"这次做完的工具"，别的什么都不碰。
 *
 * 屏幕保持干净：深灰底 + 三样调试数据；左上角永远显示状态和最近几条日志。
 * 第一帧立刻画，不等素材：否则微信会一直挂在启动图（头像那张）上。
 * ==============================================*/

/* ==================== 约定 ====================
 * 复用框架层两步：2 统一坐标、3 建舞台（这两步永不改）
 * 不用 config/objects、不用 public/support 里的业务件
 * 任何异常都画到屏幕上，不允许"什么都没发生"
 * 只写宽时，高按帧比例补（第 4 层会移进 place）
 * ==============================================*/

var screen = require('../boot/2/setCoordinateBase.js');
require('../boot/3/createStage.js');

var runtime = require('../support/runtime.js');
var drawFrame = require('../support/drawFrame.js').drawFrame;
var debugData = require('../../dev/data.js');

var ctx = runtime.get('ctx');

var BACKGROUND = '#1b1b1f';
var TEXT_COLOR = '#9fe0a8';
var ERROR_COLOR = '#ff8a7a';

var atlasImage = null;      // 图集对象
var imageReady = false;     // 图集是否已加载完
var statusText = '启动中';   // 屏幕左上角那行状态
var logLines = [];          // 最近几条日志（上屏用，最多 6 条）

// 记一条日志：控制台 + 屏幕各一份
// text - 要显示的内容
function log(text) {
  logLines.push(String(text));
  if (logLines.length > 6) logLines.shift();
  console.log('[dev] ' + text);
}

// 比例 → 像素
// ratio    - 0~1
// axisIsY  - true 表示按屏幕高算
function toPixel(ratio, axisIsY) {
  return ratio * (axisIsY ? screen.screenH : screen.screenW);
}

// 只写宽时，按帧比例补高
// item     - 数据项
// widthPx  - 已算好的像素宽
function heightOf(item, widthPx) {
  if (item.高 !== undefined) return toPixel(item.高, true);

  var frame = debugData.帧[item.帧];
  if (!frame || !(frame.w > 0)) return widthPx;

  return widthPx * (frame.h / frame.w);
}

// 画一个数据项
// item - 数据项
function paintItem(item) {
  var x = toPixel(item.横坐标, false);
  var y = toPixel(item.纵坐标, true);
  var w = toPixel(item.宽, false);

  // 纯色矩形
  if (item.色) {
    ctx.fillStyle = item.色;
    ctx.fillRect(x, y, w, toPixel(item.高, true));
    return;
  }

  // 图集帧：图还没加载好就跳过（不清空画面，状态行会说明）
  if (!imageReady) return;

  drawFrame(ctx, { img: atlasImage, frames: debugData.帧 }, item.帧,
    { x: x, y: y, w: w, h: heightOf(item, w) });
}

// 画左上角的状态和日志：任何时候都能看到"现在到哪一步了"
function paintStatus() {
  var size = Math.max(12, Math.round(screen.size(0.032)));

  ctx.save();
  ctx.font = size + 'px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // 状态行
  ctx.fillStyle = statusText.indexOf('错误') === 0 ? ERROR_COLOR : TEXT_COLOR;
  ctx.fillText(statusText, size * 0.6, size * 0.6);

  // 日志行
  for (var i = 0; i < logLines.length; i++) {
    ctx.fillStyle = '#7f8f7f';
    ctx.fillText(logLines[i], size * 0.6, size * 0.6 + size * (i + 1.4));
  }

  ctx.restore();
}

// 画一帧
function draw() {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, screen.canvasW, screen.canvasH);
  ctx.restore();

  // 数据里的东西
  for (var i = 0; i < debugData.项目.length; i++) paintItem(debugData.项目[i]);

  // 状态 + 日志永远画在最上面
  paintStatus();

  requestAnimationFrame(draw);
}

// 下载 assets 分包：里面的文件下载完才读得到
// 名字和 game.json 里的 subpackages[0].name 对应
function loadSubpackage() {
  statusText = '下载分包';

  if (!wx.loadSubpackage) {
    log('没有 loadSubpackage，直接试读图集');
    loadAtlas();
    return;
  }

  wx.loadSubpackage({
    name: 'assets',

    success: function () {
      log('分包就绪');
      loadAtlas();
    },

    fail: function (e) {
      var why = (e && (e.errMsg || e.message)) || '未知原因';
      statusText = '错误：分包下载失败';
      log('分包失败：' + why);
    },
  });
}

// 加载图集：失败时把 errMsg 一起打出来，不给"不知道为啥"
function loadAtlas() {
  statusText = '加载图集';
  log('图集 ' + debugData.图片路径);

  atlasImage = wx.createImage();

  atlasImage.onload = function () {
    imageReady = true;
    statusText = '就绪';
    log('图集加载完成 ' + atlasImage.width + 'x' + atlasImage.height);
  };

  atlasImage.onerror = function (e) {
    var why = (e && (e.errMsg || e.message)) || '没有 errMsg（多半是文件不存在）';
    statusText = '错误：图集加载失败';
    log('图集失败：' + why);
  };

  atlasImage.src = debugData.图片路径;
}

// 启动：先画一帧（把微信启动图顶掉），再下分包、加载图集
function start() {
  try {
    log('画布 ' + screen.canvasW + 'x' + screen.canvasH + ' dpr ' + screen.dpr);
    statusText = '第一帧';

    // 立刻画：不等任何素材
    draw();
    log('首帧已出');

    // 图集在分包里：不先下分包，文件根本不存在
    loadSubpackage();
  } catch (e) {
    // 任何异常都上屏：不允许白屏无信息
    statusText = '错误：' + ((e && e.message) || e);
    log('异常 ' + ((e && e.message) || e));

    try { draw(); } catch (e2) { /* 连画都失败就真没办法了 */ }
  }
}

module.exports = { start: start };
