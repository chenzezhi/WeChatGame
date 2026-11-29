'use strict';

/* ==================== 功能 ====================
 * CardArt —— 卡牌底板 + 图标
 *
 * 底板（格子底座 / 卡槽底座）按等级换颜色，图标画在底板上。
 * 美术都在「武器和格子底座」图集里，按帧名取。
 * ==============================================*/

/* ==================== 用法 ====================
 * const CardArt = require('./card-art.js');
 * const ART = require('../config/art.js');
 *
 * CardArt.drawCell(ctx, atlas, level, cx, cy, size);      // 棋盘格子底
 * CardArt.drawSlot(ctx, atlas, level, x, y, w, h);        // 商店卡槽底
 * ==============================================*/

/* ==================== 注意 ====================
 * 等级从 1 开始，映射表在 config/art.js。
 * 图集没加载好时什么都不画（不兜底）。
 * ==============================================*/

const Frames = require('./frames.js');

// 画矩形底座（卡槽那种竖长条）
// ctx, atlas - 图集
// name - 帧名
// x, y, w, h - 目标矩形
// 返回是否画出来了
function drawRect(ctx, atlas, name, x, y, w, h) {
  if (!atlas || !atlas.ready || !atlas.image) return false;

  let f = null;
  try {
    f = atlas.get(name);
  } catch (e) {
    return false;
  }
  if (!f) return false;

  // 拉伸铺满目标矩形（底座是按格子比例做的，允许轻微拉伸）
  ctx.drawImage(f.image || atlas.image, f.x, f.y, f.w, f.h, x, y, w, h);
  return true;
}

// 画棋盘格子的底座（方形，按等级上色）
// level - 1~5
// cx, cy - 格子中心
// size - 格子边长
function drawCell(ctx, atlas, level, cx, cy, size) {
  const ART = require('../config/art.js');
  const name = ART.cellBg[Math.max(0, Math.min(4, (level || 1) - 1))];
  if (!name) return false;

  return drawRect(ctx, atlas, name, cx - size / 2, cy - size / 2, size, size);
}

// 画商店卡槽的底座（竖长条，按等级上色）
// level - 1~5
// x, y, w, h - 卡槽矩形
function drawSlot(ctx, atlas, level, x, y, w, h) {
  const ART = require('../config/art.js');
  const name = ART.slotBg[Math.max(0, Math.min(4, (level || 1) - 1))];
  if (!name) return false;

  return drawRect(ctx, atlas, name, x, y, w, h);
}

// 画「底座 + 武器图标」整体（拖拽时用，保持原大小不变形）
// def - 卡牌定义（含 kind / color / name）
// level - 等级
// kind - 'cell' 方形底座 / 'slot' 竖长条底座
// x, y, w, h - 目标矩形
// iconSize - 图标高度
function drawWithBase(ctx, atlas, def, level, kind, x, y, w, h, iconSize) {
  if (kind === 'slot') drawSlot(ctx, atlas, level, x, y, w, h);
  else drawCell(ctx, atlas, level, x + w / 2, y + h / 2, w);

  // 图标居中画在底座上
  Frames.draw(ctx, atlas, def && def.icon, x + w / 2, y + h / 2, iconSize);
}

module.exports = {
  drawRect: drawRect,
  drawCell: drawCell,
  drawSlot: drawSlot,
  drawWithBase: drawWithBase,
};
