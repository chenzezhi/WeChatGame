'use strict';

/* ==================== 功能 ====================
 * MonsterSheet —— 怪物精灵图（Cocos 图集）
 *
 * 底层直接用 cocos-atlas（它已经处理好「旋转帧烘焙」和名字索引），
 * 这一层只做两件事：
 *   1. 按 名字_帧号 把帧分组成一个个动作（walk1 / atk1 / ...）
 *   2. 按时间取当前帧，用 ctx 画出来（含裁剪帧对齐）
 * ==============================================*/

/* ==================== 用法 ====================
 * MonsterSheet.load(MONSTER);
 * MonsterSheet.ready();
 * MonsterSheet.actions();
 * MonsterSheet.draw(ctx, '9591-walk1', t, cx, cy, h);
 * ==============================================*/

/* ==================== 注意 ====================
 * 图集里 rotated 的帧在 cocos-atlas 里已经烘焙成不旋转的小图，
 * 所以这里可以统一按「源矩形 + 缩放」画，不会出现歪掉或切错的问题。
 *
 * 裁剪帧对齐公式（offset 是裁剪块相对原始框中心的偏移，y 向上为正）：
 *   dx = cx + offsetX * scale - dw / 2
 *   dy = cy - offsetY * scale - dh / 2
 * ==============================================*/

const cocosAtlas = require('./cocos-atlas.js');

// 图集对象
let map = null;

// 动作名 -> [{ idx, name }, ...]（按帧号排好序）
let groups = {};

// 配置
let conf = null;

// 加载图集
// cfg - public/config/monster.js
function load(cfg) {
  conf = cfg || {};
  groups = {};

  map = cocosAtlas.create({ image: cfg.png, jsonPath: cfg.json });

  map.onReady(function () {
    buildGroups();

    const names = Object.keys(groups);
    console.log('[monster-sheet] 动作 ' + names.length + ' 个：' + names.join(', '));
  });

  map.onError(function (err) {
    console.error('[monster-sheet] 加载失败：' + ((err && err.message) || err));
  });
}

// 把 名字_帧号 分组
function buildGroups() {
  groups = {};
  if (!map || !map.names) return;

  for (let i = 0; i < map.names.length; i++) {
    const name = map.names[i];
    const m = String(name).match(/^(.*?)_(\d+)$/);
    if (!m) continue;

    const action = m[1];
    const idx = Number(m[2]);

    if (!groups[action]) groups[action] = [];
    groups[action].push({ idx: idx, name: name });
  }

  // 按帧号排序
  for (const action in groups) {
    groups[action].sort(function (a, b) { return a.idx - b.idx; });
  }
}

// 是否可用
function ready() {
  return !!(map && map.ready && Object.keys(groups).length);
}

// 所有动作名
function actions() {
  return Object.keys(groups);
}

// 某个动作有几帧
function count(action) {
  return groups[action] ? groups[action].length : 0;
}

// 画某个动作的一帧
// ctx - Canvas 2D 上下文
// action - 动作名
// tMs - 这个动作已播放多久，单位毫秒
// cx, cy - 怪物中心，单位 px
// targetH - 目标高度，单位 px
// 返回 true 表示画出来了
function draw(ctx, action, tMs, cx, cy, targetH) {
  if (!ready()) return false;

  const list = groups[action];
  if (!list || !list.length) return false;

  const frameMs = (conf && conf.frameMs) || 100;
  const i = Math.floor((tMs || 0) / frameMs) % list.length;

  let f = null;
  try {
    f = map.get(list[i].name);
  } catch (e) {
    return false;
  }
  if (!f) return false;

  // 原始框尺寸（未裁剪）
  const ow = f.width || f.w;
  const oh = f.height || f.h;

  const scale = targetH / oh;
  const dw = f.w * scale;
  const dh = f.h * scale;

  const ox = f.offsetX || 0;
  const oy = f.offsetY || 0;

  const dx = cx + ox * scale - dw / 2;
  const dy = cy - oy * scale - dh / 2;

  const src = f.image || map.image;

  ctx.save();

  // 需要水平翻转时，绕中心翻
  if (conf && conf.flipX) {
    ctx.translate(cx * 2, 0);
    ctx.scale(-1, 1);
  }

  ctx.drawImage(src, f.x, f.y, f.w, f.h, dx, dy, dw, dh);

  ctx.restore();
  return true;
}

module.exports = {
  load: load,
  ready: ready,
  actions: actions,
  count: count,
  draw: draw,
};
