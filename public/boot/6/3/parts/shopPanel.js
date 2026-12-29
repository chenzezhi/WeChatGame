'use strict';

/* ==================== 功能 ====================
 * 商店面板 —— 三张卡换新、整块藏起来、整块放回来。
 *
 * 怎么用：shopPanel.rerollCards();  shopPanel.hideShop();  shopPanel.restoreShop();
 * 约定：认 part: 'shop' 这个标记找行；reroll 不扣钱（扣钱是刷新事件自己的事）。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var cardStats = require('./cardStats.js');

// 抽三张新卡：抽武器名 → 回到 1 级 → 图标 / 底座 / 角标按表补（不扣钱）
function rerollCards() {
  var rows = state.rows;
  var pool = [];
  var cards = [];
  var n;

  for (n = 0; n < rows.length; n++) {
    if (rows[n].pool && rows[n].weapon) pool.push(rows[n].weapon);
    if (rows[n].role === 'icon') cards.push(rows[n]);
  }

  if (!pool.length) throw new Error('[shop] pool is empty');

  for (n = 0; n < cards.length; n++) {
    cards[n].weapon = pool[Math.floor(Math.random() * pool.length)];
    cards[n].level = 1;
    cardStats.sync(cards[n].slot);
  }
}

// 商店整块藏起来（开始战斗）
function hideShop() {
  for (var n = 0; n < state.rows.length; n++) {
    var row = state.rows[n];
    if (row.part !== 'shop' || !row.name) continue;

    var item = state.itemsByName[row.name];
    if (item) queue.remove(item);
  }
}

// 商店整块放回队列（回到战前界面）；已经在队列里的不重复加
function restoreShop() {
  var items = queue.list();
  var n;

  for (n = 0; n < state.rows.length; n++) {
    var row = state.rows[n];
    if (row.part !== 'shop' || !row.name) continue;

    var item = state.itemsByName[row.name];
    if (!item || items.indexOf(item) >= 0) continue;

    queue.add(item);
  }

  for (var s in state.clearedSlots) state.clearedSlots[s] = false;
}

module.exports = {
  rerollCards: rerollCards,
  hideShop: hideShop,
  restoreShop: restoreShop,
};
