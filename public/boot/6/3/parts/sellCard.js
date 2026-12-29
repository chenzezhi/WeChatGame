'use strict';

/* ==================== 功能 ====================
 * 卖掉 —— 格子上的卡拖到垃圾桶：返还原价 × 比例，卡从格子上消失。
 *
 * 怎么用：if (sellCard.hit(point)) sellCard.sell(card);
 * 约定：比例取 role: sellRatio 那行的 ratio；原价取武器表这一级的 price；
 *       垃圾桶用 role: trash 那一行的矩形做命中区；找不到就报错。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var hooks = require('../../../../support/hooks.js');
var rowUtil = require('./rowUtil.js');
var cardStats = require('./cardStats.js');
var dragCards = require('./dragCards.js');

// 点是不是落在垃圾桶上
// point - 像素坐标；返回 true / false
function hit(point) {
  var r = rowUtil.roleRow('trash').rect;

  return point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h;
}

// 卖掉格子上的卡
// card - 格子上的卡（state.cardById 里那个）
// 返回 返还的银币数
function sell(card) {
  var w = cardStats.weaponRow(card.weapon, card.level);
  var ratio = rowUtil.roleRow('sellRatio').ratio;
  var back = Math.round(Number(w.price) * ratio);
  var wallet = rowUtil.roleRow('wallet');

  wallet.text = String(Number(wallet.text) + back);

  queue.remove(card.item);
  delete state.placed[card.cellIndex];
  delete state.drags[card.dragId];
  delete state.kindOf[card.dragId];
  delete state.cardById[card.dragId];

  dragCards.refreshSpots();
  hooks.emit('sound.play', 'place');

  console.log('[scene] sell ' + w.name + ' lv' + w.level + ' +' + back + ', wallet ' + wallet.text);

  return back;
}

module.exports = {
  hit: hit,
  sell: sell,
};
