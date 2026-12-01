'use strict';

/* ==================== 功能 ====================
 * 图集数据 → 帧表
 *
 * 把"一堆套娃数组和对象"里所有带 name 和 rect 的东西挖出来，
 * 变成"名字 → 矩形"。不管套多少层、外面是什么格式，只要它长得像帧就能挖。
 * ==============================================*/

/* ==================== 用法 ====================
 * var splitAtlas = require('./splitAtlas.js');
 *
 * var frames = splitAtlas.parse(require('../../config/atlas/gameMap.js'));
 *
 * frames['gridBg1']   → { x, y, w, h, rotated }
 * ==============================================*/

/* ==================== 约定 ====================
 * 认帧的判据：对象上同时有 name（字符串）和 rect（带 x/y/width/height）
 * 不认具体引擎：Cocos 的压缩数组格式能挖，普通对象树也能挖
 * 帧名重复时后挖到的覆盖先挖到的（图集里不该出现）
 * rotated 只记录，不处理：画的时候需要旋转，这块以后再说
 * 最多挖 20 层，防止脏数据把自己绕死
 * ==============================================*/

var MAX_DEPTH = 20;

// 看一个值是不是"帧"
// v - 任意值
// 返回 { name, rect } 或 null
function asFrame(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  if (typeof v.name !== 'string' || !v.name) return null;

  var r = v.rect || v.frame;   // 不同导出工具字段名不一样
  if (!r || typeof r !== 'object') return null;
  if (typeof r.x !== 'number' || typeof r.y !== 'number') return null;

  var w = r.width !== undefined ? r.width : r.w;
  var h = r.height !== undefined ? r.height : r.h;
  if (typeof w !== 'number' || typeof h !== 'number') return null;

  return { name: v.name, rect: { x: r.x, y: r.y, w: w, h: h }, rotated: !!v.rotated };
}

// 深度优先地把整棵数据挖一遍
// v   - 当前节点
// out - 结果表：名字 → { x, y, w, h, rotated }
// d   - 当前深度
function dig(v, out, d) {
  if (d > MAX_DEPTH || v === null || typeof v !== 'object') return;

  var f = asFrame(v);
  if (f) {
    out[f.name] = {
      x: f.rect.x,
      y: f.rect.y,
      w: f.rect.w,
      h: f.rect.h,
      rotated: f.rotated,
    };
  }

  // 数组和对象都往下走；对象的键没有顺序要求
  var keys = Object.keys(v);
  for (var i = 0; i < keys.length; i++) {
    dig(v[keys[i]], out, d + 1);
  }
}

// 解析图集数据，得到帧表
// data - 已经解析过的数据（数组 / 对象 / 嵌套都行）
// 返回 { 帧名: { x, y, w, h, rotated }, … }
function parse(data) {
  var out = {};
  dig(data, out, 0);
  return out;
}

module.exports = {
  parse: parse,
};
