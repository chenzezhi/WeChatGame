'use strict';

/* ==================== 功能 ====================
 * MapDecor —— 地图边缘的树木装饰
 *
 * 棋盘外铺一圈树：越靠屏幕边缘越密，棋盘周围留安全区。
 * 生成一次 → 一次性烘焙成离屏画布 → 每帧只 drawImage 一次。
 * ==============================================*/

/* ==================== 用法 ====================
 * const decor = MapDecor.build(board, { width: w, height: h, zoom: 0.5 });
 * MapDecor.prewarm(mapAtlas, decor);      // 图集一就绪就烘焙
 * MapDecor.draw(ctx, mapAtlas, decor);    // 每帧
 * ==============================================*/

/* ==================== 注意 ====================
 * 烘焙要等图集就绪（atlas.ready），所以 prewarm 里挂 onReady。
 * 离屏画布按 BAKE_SCALE 缩小，避免超大画布在部分机型上失败。
 * 任何一步失败都只打日志，不抛错——装饰不该拖垮整个画面。
 * ==============================================*/

const ART = require('../config/art.js');
const Frames = require('./frames.js');

// 烘焙缩放（世界坐标 × 这个值 = 离屏画布像素）
const BAKE_SCALE = 0.5;

// 离屏画布边长上限
const MAX_CANVAS = 2048;

// 随机挑一种树
function pickTree() {
  const list = ART.trees || [];
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}

// 生成装饰数据
// board - Board 对象
// env - { width, height, zoom }
// 返回 { spots, bounds, scale, canvas, baked, baking }
function build(board, env) {
  const empty = {
    spots: [],
    bounds: { x: 0, y: 0, w: 0, h: 0 },
    scale: BAKE_SCALE,
    canvas: null,
    baked: false,
    baking: false,
  };
  if (!board || !board.cellW) return empty;

  const cw = board.cellW;
  const e = env || {};
  const zoom = e.zoom || 0;

  const bx0 = board.originX;
  const by0 = board.originY;
  const bx1 = bx0 + board.width;
  const by1 = by0 + board.height;

  // 棋盘中心（= 篝火位置 = 缩放中心）
  const cx = bx0 + board.width / 2;
  const cy = by0 + board.height / 2;

  // 可视世界范围：屏幕 ÷ 缩放，以棋盘中心展开
  let left = bx0 - cw * 1.5;
  let right = bx1 + cw * 1.5;
  let top = by0 - cw * 1.5;
  let bottom = by1 + cw * 1.5;

  // 用「屏幕四角反算世界坐标」，而不是拿屏幕中心对称推
  // 因为缩放中心是篝火（棋盘中心），它不在屏幕正中，对称推会导致上下覆盖不均
  if (zoom > 0 && e.width && e.height) {
    const worldX = function (sx) { return cx + (sx - cx) / zoom; };
    const worldY = function (sy) { return cy + (sy - cy) / zoom; };

    left = worldX(0) - cw * 1.5;
    right = worldX(e.width) + cw * 1.5;
    top = worldY(0) - cw * 1.5;
    bottom = worldY(e.height) + cw * 1.5;
  }

  // 棋盘半径 / 最远角落半径（单位：格）
  const innerR = Math.sqrt((board.width / 2) ** 2 + (board.height / 2) ** 2) / cw;
  const outerR = Math.sqrt(
    Math.max((left - cx) ** 2, (right - cx) ** 2) + Math.max((top - cy) ** 2, (bottom - cy) ** 2)
  ) / cw;

  const spots = [];

  // 撒点间距：远小于一格，才会显得茂密
  const step = cw * 0.45;

  for (let y = top; y <= bottom; y += step) {
    for (let x = left; x <= right; x += step) {
      const jx = x + (Math.random() - 0.5) * step * 0.9;
      const jy = y + (Math.random() - 0.5) * step * 0.9;

      // 离棋盘中心的距离（单位：格）
      const dist = Math.sqrt((jx - cx) ** 2 + (jy - cy) ** 2) / cw;

      // 棋盘周围安全区
      if (dist < innerR + 1.0) continue;

      const t = Math.min(1, (dist - innerR - 1.0) / Math.max(1, outerR - innerR - 1.0));

      // 近处很疏（10%）→ 远处极密（98%）
      const density = 0.1 + t * 0.88;
      if (Math.random() > density) continue;

      const name = pickTree();
      if (!name) continue;

      spots.push({
        name: name,
        x: jx,
        y: jy,
        size: cw * (0.55 + Math.random() * 0.7),
      });
    }
  }

  // 画布太大就再缩一点
  let scale = BAKE_SCALE;
  const wWorld = right - left;
  const hWorld = bottom - top;
  if (wWorld * scale > MAX_CANVAS) scale = MAX_CANVAS / wWorld;
  if (hWorld * scale > MAX_CANVAS) scale = Math.min(scale, MAX_CANVAS / hWorld);

  return {
    spots: spots,
    bounds: { x: left, y: top, w: wWorld, h: hWorld },
    scale: scale,
    canvas: null,
    baked: false,
    baking: false,
  };
}

// 把树一次性画到离屏画布
// 返回是否烘焙成功
function bake(atlas, decor) {
  if (!atlas || !atlas.ready || !atlas.image) return false;
  if (!decor || decor.baked || decor.baking) return false;
  if (!decor.spots.length) return false;
  if (typeof wx === 'undefined' || !wx.createCanvas) return false;

  decor.baking = true;

  let canvas = null;
  try {
    canvas = wx.createCanvas();
  } catch (err) {
    decor.baking = false;
    return false;
  }
  if (!canvas) {
    decor.baking = false;
    return false;
  }

  const s = decor.scale;
  const b = decor.bounds;

  canvas.width = Math.max(1, Math.round(b.w * s));
  canvas.height = Math.max(1, Math.round(b.h * s));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    decor.baking = false;
    return false;
  }

  try {
    for (let i = 0; i < decor.spots.length; i++) {
      const d = decor.spots[i];
      Frames.draw(ctx, atlas, d.name, (d.x - b.x) * s, (d.y - b.y) * s, d.size * s);
    }
  } catch (err) {
    console.error('[map-decor] 烘焙出错：' + err.message);
  }

  decor.canvas = canvas;
  decor.baked = true;
  decor.baking = false;

  console.log('[map-decor] 树 ' + decor.spots.length + ' 棵，已烘焙 ' + canvas.width + 'x' + canvas.height);
  return true;
}

// 预热：图集一就绪就烘焙，趁加载阶段做完
function prewarm(atlas, decor) {
  if (!decor || decor.baked || !decor.spots.length) return;

  if (atlas && atlas.onReady) {
    atlas.onReady(function () {
      bake(atlas, decor);
    });
    return;
  }

  bake(atlas, decor);
}

// 每帧画（只画一张烘焙好的图）
function draw(ctx, atlas, decor) {
  if (!decor || !decor.spots || !decor.spots.length) return;

  try {
    if (!decor.baked) {
      if (!bake(atlas, decor)) return;   // 图集还没好，这一帧先不画
    }

    const b = decor.bounds;
    ctx.drawImage(decor.canvas, b.x, b.y, b.w, b.h);
  } catch (err) {
    // 装饰画不出来也不该拖垮整个画面
    decor.spots = [];
    console.error('[map-decor] 绘制失败：' + err.message);
  }
}

module.exports = { build: build, draw: draw, prewarm: prewarm };
