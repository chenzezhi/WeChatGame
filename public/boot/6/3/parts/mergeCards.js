'use strict';

/* ==================== 功能 ====================
 * 合成 —— 拖的那张落到已有卡的格子上：同名同级就并成一张，升一级（底座颜色 / 角标跟着换）。
 *
 * 怎么用：mergeCards.tryMerge(格子上的卡, 目标卡) → 合成了并摘掉拖的那张
 *       mergeCards.tryMergeInto({ weapon, level }, 目标卡) → 只升级（商店卡还没落格，扣钱清卡位由调用方做）
 * 约定：升到武器表里没有的下一级 = 满级，不合成；
 *       合完把拖的那张从格子 / 队列 / 拖动表里清掉（它已经并进目标卡）。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var cardStats = require('./cardStats.js');

// 能不能合：同名 + 同级 + 还能升级（满级 / 不同 → null）
// src - { weapon, level }（拖的那张，商店卡或格子卡）；dst - 格子上原本那张卡
function nextOf(src, dst) {
  if (src.weapon !== dst.weapon || src.level !== dst.level) return null;

  return cardStats.nextRow(src.weapon, src.level);
}

// 目标卡升到 next 这一级：等级 / 角标 / 底座颜色
function apply(dst, next) {
  dst.level = next.level;
  if (dst.countPart) dst.countPart.row.text = next.shots ? '×' + next.shots : '';
  if (dst.basePart) dst.basePart.row.frame = cardStats.baseRow(next.level).frame;

  console.log('[scene] merge ' + dst.weapon + ' lv' + dst.level);
}

// 商店卡拖到有卡的格子：能合就只升级目标卡（扣钱 + 清卡位由调用方做）
function tryMergeInto(src, dst) {
  var next = nextOf(src, dst);
  if (!next) return false;

  apply(dst, next);
  return true;
}

// 格子上的卡拖到另一张上：能合就升级目标卡，并把拖的那张从格子 / 队列 / 拖动表里清掉
function tryMerge(src, dst) {
  var next = nextOf(src, dst);
  if (!next) return false;

  apply(dst, next);

  queue.remove(src.item);
  delete state.placed[src.cellIndex];
  delete state.drags[src.dragId];
  delete state.kindOf[src.dragId];
  delete state.cardById[src.dragId];

  return true;
}

module.exports = {
  tryMerge: tryMerge,
  tryMergeInto: tryMergeInto,
};
