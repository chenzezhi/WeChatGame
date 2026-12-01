'use strict';

/* ==================== 功能 ====================
 * 渲染器 —— 按队列顺序，逐项执行绘制。
 *
 * 每帧两件事：清屏、按顺序调每一项的 draw。
 * 不认识层号、不认识内容、不认识游戏。
 * ==============================================*/

/* ==================== 用法 ====================
 * var renderer = require('./renderer.js');
 *
 * renderer.draw(ctx);   // 每帧调一次
 * ==============================================*/

/* ==================== 约定 ====================
 * 只认 { draw(ctx) } 这个接口，不知道项的层号
 * 顺序由队列保证，这里不做排序
 * 出错不吞：交给调用方（第 7 步）的 try/catch
 * 清屏用画布物理尺寸，先复位变换，不管 dpr 多少都对
 * ==============================================*/

var runtime = require('./runtime.js');
var queue = require('./renderQueue.js');

// 清屏：临时复位变换，用画布物理宽高擦一次
// ctx    - 2D 上下文
// canvas - 上屏画布，拿物理宽高
function clear(ctx, canvas) {
  if (!canvas) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

// 画一帧
// ctx - 2D 上下文，已经按 dpr 变换过
function draw(ctx) {
  if (!ctx) return;

  // 已经报过致命错：不去覆盖错误屏
  if (runtime.get('fatal')) return;

  clear(ctx, runtime.get('canvas'));

  // 缩放不在这里做：只有战场（棋盘/人物/篝火/怪物/子弹）自己缩，
  // 界面（商店、HUD、银币、齿轮、垃圾桶）永远原样 —— 见 support/world.js
  var items = queue.list();
  for (var i = 0; i < items.length; i++) {
    items[i].draw(ctx);
  }
}

module.exports = {
  draw: draw,
};
