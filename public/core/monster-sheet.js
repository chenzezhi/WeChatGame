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
 * Cocos 的 rect 是左下角原点，canvas 是左上角，所以源 y 要翻：
 *   srcY = 图高 - (rect.y + rect.h)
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
  const boxW = ow * scale;
  const boxH = oh * scale;

  const ox = (f.offset && f.offset.x) || 0;
  const oy = (f.offset && f.offset.y) || 0;

  // 源矩形：Cocos 的 y 是左下角原点，要翻过来
  const srcY = img.height - (r.y + r.height);

  // 目标位置：原始框居中，裁剪块按 offset 摆进去
  const dx = cx - boxW / 2 + ox * scale;
  const dy = cy + boxH / 2 - (oy + r.height) * scale;

  const dw = r.width * scale;
  const dh = r.height * scale;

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
