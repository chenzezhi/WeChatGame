'use strict';

/* ==================== 功能 ====================
 * MonsterSheet —— 怪物精灵图（Cocos 图集）
 *
 * 读一份 Cocos 导出的 json（帧名带动作和帧号，比如 9591-walk1_06），
 * 按动作分组后逐帧播放。支持裁剪帧对齐（不抖）和 y 轴翻转。
 * ==============================================*/

/* ==================== 用法 ====================
 * const MonsterSheet = require('./monster-sheet.js');
 * const MONSTER = require('../config/monster.js');
 *
 * MonsterSheet.load(MONSTER);
 * MonsterSheet.ready();
 * MonsterSheet.actions();                          // ['9591-walk1', ...]
 * MonsterSheet.draw(ctx, '9591-walk1', t, cx, cy, h);
 * ==============================================*/

/* ==================== 注意 ====================
 * rect.y 是从图片顶部算的（和 canvas 一致），直接用；
 * v 偏移在 offset 里（y 向上为正），要把裁剪块摆回原始框的中心。
 *
 * 每帧裁剪尺寸不一样（trimmed），必须用 originalSize + offset 摆回同一个框，
 * 否则播放时会一帧大一点、位置抖一下。
 * ==============================================*/

const texture = require('./texture.js');

// 图片（texture.load 的结果）
let img = null;

// 动作名 -> 帧数组（按帧号排好序）
let groups = {};

// 配置
let conf = null;

// 把 json 摊平成帧列表，并按动作分组
// data - json 解析结果（外壳套了好几层，递归翻到底）
// 返回 { 动作名: [帧, ...] }
function groupFrames(data) {
  const out = {};

  function walk(node) {
    if (!node || typeof node !== 'object') return;

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) walk(node[i]);
      return;
    }

    // 命中帧
    if (node.name && node.rect) {
      const m = String(node.name).match(/^(.*?)_(\d+)$/);

      if (m) {
        const action = m[1];
        const idx = Number(m[2]);

        if (!out[action]) out[action] = [];
        out[action].push({ idx: idx, f: node });
      }
      return;
    }

    for (const k in node) {
      if (Object.prototype.hasOwnProperty.call(node, k)) walk(node[k]);
    }
  }

  walk(data);

  // 按帧号排序，剥掉外层包装
  const ret = {};
  for (const action in out) {
    ret[action] = out[action]
      .sort(function (a, b) { return a.idx - b.idx; })
      .map(function (x) { return x.f; });
  }
  return ret;
}

// 加载图集
// cfg - public/config/monster.js
function load(cfg) {
  conf = cfg || {};
  groups = {};

  // 1. 读 json
  try {
    if (typeof wx === 'undefined' || !wx.getFileSystemManager) {
      throw new Error('当前环境读不了包内文件');
    }

    const text = wx.getFileSystemManager().readFileSync(cfg.json, 'utf8');
    groups = groupFrames(JSON.parse(text));

    const names = Object.keys(groups);
    console.log('[monster-sheet] 动作 ' + names.length + ' 个：' + names.join(', '));

  } catch (err) {
    console.error('[monster-sheet] json 读取失败：' + err.message);
  }

  // 2. 读图
  if (cfg.png) {
    texture.load(
      cfg.png,
      function (t) {
        img = t;
        console.log('[monster-sheet] 图 ' + t.width + 'x' + t.height);
      },
      function (err) {
        console.warn('[monster-sheet] 图加载失败：' + err.message);
      }
    );
  }
}

// 是否可用（图 + json 都就绪）
function ready() {
  return !!(img && img.image && Object.keys(groups).length);
}

// 所有动作名
function actions() {
  return Object.keys(groups);
}

// 某个动作有几帧
function count(action) {
  return groups[action] ? groups[action].length : 0;
}

// 把某个动作的某一帧画出来
// ctx - Canvas 2D 上下文
// action - 动作名
// tMs - 这个动作已经播了多久，单位毫秒
// cx, cy - 怪物中心，单位 px
// targetH - 目标高度，单位 px
// 返回 true 表示画出来了
function draw(ctx, action, tMs, cx, cy, targetH) {
  if (!ready()) return false;

  const list = groups[action];
  if (!list || !list.length) return false;

  const frameMs = (conf && conf.frameMs) || 100;
  const i = Math.floor((tMs || 0) / frameMs) % list.length;
  const f = list[i];

  const r = f.rect;
  const ow = (f.originalSize && f.originalSize.width) || r.width;
  const oh = (f.originalSize && f.originalSize.height) || r.height;

  const scale = targetH / oh;

  const ox = (f.offset && f.offset.x) || 0;
  const oy = (f.offset && f.offset.y) || 0;

  // 源矩形：rect.y 就是从图片顶部算的，直接用，不要再翻
  const srcY = r.y;

  const dw = r.width * scale;
  const dh = r.height * scale;

  // 目标位置：
  // offset 是「裁剪块中心」相对「原始框中心」的偏移（y 向上为正）
  const boxLeft = cx - (ow * scale) / 2;
  const boxTop = cy - (oh * scale) / 2;

  const trimCenterX = boxLeft + (ow / 2 + ox) * scale;
  const trimCenterY = boxTop + (oh / 2 - oy) * scale;

  const dx = trimCenterX - dw / 2;
  const dy = trimCenterY - dh / 2;

  ctx.save();

  // 需要水平翻转时，绕中心翻
  if (conf && conf.flipX) {
    ctx.translate(cx * 2, 0);
    ctx.scale(-1, 1);
  }

  ctx.drawImage(img.image, r.x, srcY, r.width, r.height, dx, dy, dw, dh);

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
