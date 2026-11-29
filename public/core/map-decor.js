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
// 返回 [{ name, x, y, size }, ...]
function build(board) {
  const out = [];
  if (!board || !board.cellW) return out;

  const cw = board.cellW;
  const x0 = board.originX;
  const y0 = board.originY;
  const w = board.width;
  const h = board.height;

  // 一排树：从 x 起，横向铺到 w 宽，稀疏随机
  function row(startY, dir, density) {
    for (let x = x0 - cw * 0.6; x < x0 + w + cw * 0.6; x += cw * 0.85) {
      if (Math.random() > density) continue;

      const name = pickTree();
      if (!name) continue;

      out.push({
        name: name,
        x: x + (Math.random() - 0.5) * cw * 0.35,
        y: startY + dir * Math.random() * cw * 0.45,
        size: cw * (0.6 + Math.random() * 0.5),
      });
    }
  }

  // 棋盘上方 2 排、下方 2 排
  row(y0 - cw * 0.75, -1, 0.75);
  row(y0 - cw * 1.45, -1, 0.55);
  row(y0 + h + cw * 0.75, 1, 0.75);
  row(y0 + h + cw * 1.45, 1, 0.55);

  // 左右各一列
  const col = function (startX, dir, density) {
    for (let y = y0 - cw * 0.4; y < y0 + h + cw * 0.4; y += cw * 0.9) {
      if (Math.random() > density) continue;

      const name = pickTree();
      if (!name) continue;

      out.push({
        name: name,
        x: startX + dir * Math.random() * cw * 0.4,
        y: y + (Math.random() - 0.5) * cw * 0.3,
        size: cw * (0.55 + Math.random() * 0.45),
      });
    }
  };

  col(x0 - cw * 0.8, -1, 0.6);
  col(x0 + w + cw * 0.8, 1, 0.6);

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
