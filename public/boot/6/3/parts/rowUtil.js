'use strict';

/* ==================== 功能 ====================
 * 行的工具 —— 按数据行取东西：素材、层号、角色、矩形换算。
 *
 * 怎么用：var rowUtil = require('./rowUtil.js'); rowUtil.assetOf(row) …
 * 约定：只读 state，不改它的结构。
 * ==============================================*/

var state = require('./state.js');
var screen = require('../../../2/setCoordinateBase.js');

// 每行都要区域四个数（平铺行的 rect 由它算）
function checkArea(row) {
  if (row.x === undefined || row.y === undefined || row.w === undefined || row.h === undefined) {
    throw new Error('[scene] ' + row.name + ' missing x / y / w / h');
  }
}

// 取素材：没载进来就报错
function assetOf(row) {
  var asset = state.assets[row.image];
  if (!asset) throw new Error('[scene] ' + row.name + ': image not loaded: ' + row.image);
  return asset;
}

// 层号：数据里写数字（越小越靠上），没写就用给的默认层
function layerOf(row, def) {
  if (row.layer === undefined) return def;

  if (typeof row.layer !== 'number') {
    throw new Error('[scene] ' + row.name + ' layer must be a number: ' + row.layer);
  }

  return row.layer;
}

// 按 role 找一行（role 是数据里写的标记，代码里不出现具体名字）
function roleRow(role) {
  for (var n = 0; n < state.rows.length; n++) {
    if (state.rows[n].role === role) return state.rows[n];
  }

  throw new Error('[scene] no row with role: ' + role);
}

// 像素矩形 → 比例矩形（命中区要用比例）
function ratioRect(rect) {
  return {
    x: rect.x / screen.screenW,
    y: rect.y / screen.screenH,
    w: rect.w / screen.screenW,
    h: rect.h / screen.screenH,
  };
}

// 一块矩形按它在卡片里的相对位置，换算进目标矩形（卡片 → 格子）
function relativeRect(rect, from, to) {
  return {
    x: to.x + (rect.x - from.x) / from.w * to.w,
    y: to.y + (rect.y - from.y) / from.h * to.h,
    w: rect.w / from.w * to.w,
    h: rect.h / from.h * to.h,
  };
}

module.exports = {
  checkArea: checkArea,
  assetOf: assetOf,
  layerOf: layerOf,
  roleRow: roleRow,
  ratioRect: ratioRect,
  relativeRect: relativeRect,
};
