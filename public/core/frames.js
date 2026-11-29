'use strict';

/* ==================== 功能 ====================
 * Frames —— 从 Cocos 图集里按名字取一张图，用 ctx 画出来
 *
 * asset-manager 负责把图集读进来（名字 -> 帧），这里只负责「拿名字画图」，
 * 让战斗画面能直接用图集里的美术（垃圾桶、BOSS 横幅、格子上限底图等）。
 * ==============================================*/

/* ==================== 用法 ====================
 * const Frames = require('./frames.js');
 * const am = require('./asset-manager.js').atlas('gameMap');
 *
 * Frames.draw(ctx, am, 'recycle', cx, cy, 60);   // 返回是否画成功
 * ==============================================*/

/* ==================== 注意 ====================
 * 帧必须是「乱排图集」那种（cocos-atlas），规整网格的精灵图请用 atlas.js。
 * 图集还没加载完时 draw 返回 false，调用方可以退回代码画的形状。
 * ==============================================*/

// 画一张命名帧
// ctx - Canvas 2D 上下文
// atlas - asset-manager.atlas(...) 得到的对象
// name - 帧名
// cx, cy - 目标中心，单位 px
// targetH - 目标高度，单位 px
// 返回 true 表示画出来了
function draw(ctx, atlas, name, cx, cy, targetH) {
  if (!atlas || !atlas.ready || !atlas.image) return false;

  let f = null;
  try {
    f = atlas.get(name);
  } catch (e) {
    return false;
  }
  if (!f) return false;

  const scale = targetH / f.h;
  const dw = f.w * scale;
  const dh = f.h * scale;

  // 帧上的图就在大图里，直接按源矩形画
  ctx.drawImage(f.image || atlas.image, f.x, f.y, f.w, f.h, cx - dw / 2, cy - dh / 2, dw, dh);
  return true;
}

// 画一张命名帧，并指定目标宽度（按宽度缩）
// 返回 true 表示画出来了
function drawByWidth(ctx, atlas, name, cx, cy, targetW) {
  if (!atlas || !atlas.ready || !atlas.image) return false;

  let f = null;
  try {
    f = atlas.get(name);
  } catch (e) {
    return false;
  }
  if (!f) return false;

  const scale = targetW / f.w;
  const dw = f.w * scale;
  const dh = f.h * scale;

  ctx.drawImage(f.image || atlas.image, f.x, f.y, f.w, f.h, cx - dw / 2, cy - dh / 2, dw, dh);
  return true;
}

module.exports = { draw: draw, drawByWidth: drawByWidth };
