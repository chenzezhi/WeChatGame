'use strict';

/* ==================== 功能 ====================
 * 合成 —— 拖的那张落到已有卡的格子上：同名同级就并成一张，升一级（底座颜色 / 角标跟着换）。
 *
 * 怎么用：mergeCards.tryMerge(拖的卡, 格子上的卡) → true 合成了 / false 没合（交给互换）
 * 约定：升到武器表里没有的下一级 = 满级，不合成；
 *       合完把拖的那张从格子 / 队列 / 拖动表里清掉（它已经并进目标卡）。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var cardStats = require('./cardStats.js');

// 试一试合成：同名 + 同级 + 还能升级
// src - 拖过来的卡；dst - 格子上原本那张卡
// 返回 成没成（布尔）
function tryMerge(src, dst) {
  if (src.weapon !== dst.weapon || src.level !== dst.level) return false;

  var next = cardStats.nextRow(src.weapon, src.level);
  if (!next) return false;

  dst.level = next.level;
  if (dst.countPart) dst.countPart.row.text = next.shots ? '×' + next.shots : '';
  if (dst.basePart) dst.basePart.row.frame = cardStats.baseRow(next.level).frame;

  queue.remove(src.item);
  delete state.placed[src.cellIndex];
  delete state.drags[src.dragId];
  delete state.kindOf[src.dragId];
  delete state.cardById[src.dragId];

  console.log('[scene] merge ' + dst.weapon + ' lv' + dst.level);

  return true;
}

module.exports = {
  tryMerge: tryMerge,
};
