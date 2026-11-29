'use strict';

/* ==================== 功能 ====================
 * FxDebug —— 特效切图的调试视图
 *
 * 把特效大图（半透明）铺在屏幕上，再用方框画出 json 里每一个切图矩形，
 * 一眼就能看出方框有没有套准图上的小图。
 *
 * 旋转帧用红框、普通帧用蓝框，左上角显示统计数字。
 * ==============================================*/

/* ==================== 用法 ====================
 * const FxDebug = require('./fx-debug.js');
 *
 * // 在 config/art.js 里把 fxDebug 设成 true 就会走这里
 * FxDebug.draw(ctx, canvasW, canvasH);
 * ==============================================*/

/* ==================== 注意 ====================
 * 这里是唯一合理读 json 原文的地方：
 * cocos-atlas 加载后会把旋转帧的坐标改写成烘焙后的值，
 * 调试要的是「json 里写的原始矩形」，所以直接读文件。
 * ==============================================*/

var texture = require('./texture.js');
var FXCFG = require('../config/fx.js');

// 已解析的 json，结构 { frames: [...] }
var data = null;

// 大图 { image, width, height }
var img = null;

// 是否已经开始加载
var started = false;

// 调试哪个特效
var target = 'boom';

// 读 json + 载图，只做一次
function load() {
  if (started) return;
  started = true;

  var e = FXCFG.effects[target];
  if (!e) return;

  var base = FXCFG.dir + e.name;

  try {
    var fs = wx.getFileSystemManager();
    data = JSON.parse(fs.readFileSync(base + '.json', 'utf8'));
  } catch (err) {
    console.error('[fx-debug] 读 json 失败：' + (err && err.message));
    data = null;
  }

  texture.load(base + '.png', function (t) {
    img = t;
  });
}

// 画调试视图
// ctx - Canvas 2D 上下文，屏幕坐标
// w, h - 画布宽高，单位 px
function draw(ctx, w, h) {
  load();

  // 背景：浅灰，让透明区域也能看清边框
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, w, h);

  if (!img) {
    text(ctx, '正在加载大图...', 20, 40);
    return;
  }

  // 等比缩放铺满，居中
  var s = Math.min(w / img.width, h / img.height);
  var dw = img.width * s;
  var dh = img.height * s;
  var ox = (w - dw) / 2;
  var oy = (h - dh) / 2;

  // 大图本身画淡一点，方便看方框有没有对
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.drawImage(img.image, ox, oy, dw, dh);
  ctx.restore();

  // 外框：大图边界
  ctx.strokeStyle = '#888';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox, oy, dw, dh);

  var frames = (data && data.frames) || [];
  var rotated = 0;

  for (var i = 0; i < frames.length; i++) {
    var f = frames[i];
    var r = f.rect;
    if (!r) continue;

    if (f.rotated) rotated++;

    // 旋转帧红框，普通帧蓝框
    ctx.strokeStyle = f.rotated ? '#e02020' : '#0070ff';
    ctx.lineWidth = f.rotated ? 2 : 1;

    ctx.strokeRect(ox + r.x * s, oy + r.y * s, r.width * s, r.height * s);
  }

  // 顶部信息
  ctx.fillStyle = '#000';
  text(ctx, '特效 ' + (FXCFG.effects[target] || {}).name +
    '  图 ' + img.width + 'x' + img.height +
    '  帧 ' + frames.length + '（旋转 ' + rotated + '，红框）', 12, 24);

  text(ctx, '蓝/红框 = json 切图矩形，看它有没有正好套住图上的小图', 12, h - 16);
}

// 画一行字
// ctx - 上下文
// s - 文本
// x, y - 左上角
function text(ctx, s, x, y) {
  ctx.font = '16px sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(s, x, y);
}

module.exports = {
  draw: draw,
};
