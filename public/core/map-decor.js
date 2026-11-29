'use strict';

/* ==================== 功能 ====================
 * MapDecor —— 地图装饰（边缘树木）
 *
 * 在棋盘外围随机撒一些树/草丛，让地图不那么空旷。
 * 位置在创建时随机生成一次，之后每帧照着画，不会闪。
 * ==============================================*/

/* ==================== 用法 ====================
 * const MapDecor = require('./map-decor.js');
 * const list = MapDecor.build(board);        // 生成一次
 * MapDecor.draw(ctx, atlas, list);           // 每帧画
 * ==============================================*/

/* ==================== 注意 ====================
 * 坐标是「世界坐标」，所以战斗时画面缩小，装饰会跟着缩，不会突兀。
 * 树木只铺在棋盘外圈，不会压到格子上。
 * ==============================================*/

const ART = require('../config/art.js');
const Frames = require('./frames.js');

// 随机挑一种树
function pickTree() {
  const list = ART.trees || [];
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}

// 生成装饰列表
// board - Board 对象（要有 originX / originY / width / height / cellW）
// env - { width, height, zoom }：屏幕尺寸和战斗缩放倍数
//       传了就能按「缩放后的可视范围」铺满，边缘不会空
//       不传就退回只铺棋盘外 2 排
// 返回 [{ name, x, y, size }, ...]
function build(board, env) {
  const out = [];
  if (!board || !board.cellW) return out;

  const cw = board.cellW;
  const e = env || {};
  const zoom = e.zoom || 0;

  const bx0 = board.originX;
  const by0 = board.originY;
  const bx1 = bx0 + board.width;
  const by1 = by0 + board.height;

  // 棋盘中心（= 篝火位置，也是缩放中心）
  const cx = bx0 + board.width / 2;
  const cy = by0 + board.height / 2;

  // 可视世界的范围：屏幕尺寸 ÷ 缩放倍数，再以棋盘中心展开
  let left = bx0 - cw * 1.2;
  let right = bx1 + cw * 1.2;
  let top = by0 - cw * 1.2;
  let bottom = by1 + cw * 1.2;

  if (zoom > 0 && e.width && e.height) {
    const halfW = (e.width / 2) / zoom;
    const halfH = (e.height / 2) / zoom;
    left = cx - halfW;
    right = cx + halfW;
    top = cy - halfH;
    bottom = cy + halfH;
  }

  // 棋盘外再留一圈缓冲，避免树压到格子上
  const safeX0 = bx0 - cw * 0.55;
  const safeX1 = bx1 + cw * 0.55;
  const safeY0 = by0 - cw * 0.55;
  const safeY1 = by1 + cw * 0.55;

  // 棋盘半径与「世界角落」半径，用来把距离归一化
  const innerRadius = Math.sqrt((board.width / 2) ** 2 + (board.height / 2) ** 2) / cw;
  const outerRadius = Math.sqrt(
    Math.max((left - cx) ** 2, (right - cx) ** 2) +
    Math.max((top - cy) ** 2, (bottom - cy) ** 2)
  ) / cw;

  const step = cw * 1.05;

  for (let y = top; y <= bottom; y += step) {
    for (let x = left; x <= right; x += step) {
      // 棋盘范围内不撒
      if (x > safeX0 && x < safeX1 && y > safeY0 && y < safeY1) continue;

      // 离棋盘中心多远（单位：格）
      const dcx = x - cx;
      const dcy = y - cy;
      const dist = Math.sqrt(dcx * dcx + dcy * dcy) / cw;

      // 棋盘半径（对角线一半，单位：格）
      const innerR = innerRadius;
      const outerR = outerRadius;

      // 棋盘周围留安全区：太近直接跳过
      if (dist < innerR + 1.2) continue;

      // 从「安全区边缘」到「世界角落」按距离线性加密：远处密、近处疏
      const t = Math.min(1, (dist - innerR - 1.2) / Math.max(1, outerR - innerR - 1.2));
      const density = 0.18 + t * 0.77;   // 近处 18% → 远处 95%

      if (Math.random() > density) continue;

      const name = pickTree();
      if (!name) continue;

      out.push({
        name: name,
        x: x + (Math.random() - 0.5) * cw * 0.5,
        y: y + (Math.random() - 0.5) * cw * 0.5,
        size: cw * (0.6 + Math.random() * 0.55),
      });
    }
  }

  return out;
}

// 画装饰
// ctx - Canvas 2D 上下文（已经在世界坐标里）
// atlas - 图集对象
// list - build 的结果
function draw(ctx, atlas, list) {
  if (!list || !list.length) return;

  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    Frames.draw(ctx, atlas, d.name, d.x, d.y, d.size);
  }
}

module.exports = { build: build, draw: draw };
