'use strict';

/* ==================== 功能 ====================
 * 第 6 步 6 商店玩法 —— 银币、刷新、卡牌。
 *
 * 数据：卡池来自 config/objects/cards.js（类型 card），刷新时抽 3 张
 * 画：卡牌是运行时造的对象，走 support/drawCard.js（和静态卡同一份画法）
 * 事件：只接 点击刷新；按钮上的按压态由 6-4 管，这里不碰
 * ==============================================*/

/* ==================== 约定 ====================
 * 卡位来自数据（名字 卡位1..3 现在是 slot1..3），卡牌画在卡位上
 * 刷新要花银币；银币不够就不刷，也不涨价
 * 卡牌对象只活在内存里，不进 data.rows：它没有布局，位置跟卡位走
 * 改数字只改对象上的 文字，text 那一路画的时候才读
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var queue = require('../../../support/renderQueue.js');
var drawFrameMod = require('../../../support/drawFrame.js');
var drawCardMod = require('../../../support/drawCard.js');

// ── 数值参数（以后想调只动这几行）
var COIN_START = 100;    // 初始银币
var PRICE_START = 15;    // 刷新初始价
var PRICE_STEP = 1;      // 每刷一次涨多少
var SLOT_COUNT = 3;      // 商店几个卡位

var scene = runtime.get('scene') || {};
var data = runtime.get('data') || {};
var objects = scene.objects || {};

// 画卡牌要用的一套工具，和 kinds 拿到的 ctx 一样
var ctx = {
  assets: runtime.get('assets') || {},
  frames: data.frames || {},
  queue: queue,
  drawFrame: drawFrameMod.drawFrame,
  drawCard: drawCardMod.drawCard,
};

// ── 状态
var coin = COIN_START;
var price = PRICE_START;
var cards = [];          // 当前几个卡位上是什么（null = 空位）
var items = [];          // 卡牌对应的队列项，重画前先删掉

// 卡位对象（来自数据）
var slots = [];
var i;

for (i = 1; i <= SLOT_COUNT; i++) {
  if (objects['slot' + i]) slots.push(objects['slot' + i]);
}

// 银币余额 / 刷新价的文字对象
var coinLabel = objects['余额'] || null;
var priceLabel = objects['刷新价格'] || null;

// 卡池：类型是 card 的行
var pool = [];

for (i = 0; i < (data.rows || []).length; i++) {
  if (data.rows[i]['类型'] === 'card') pool.push(data.rows[i]);
}

// 数字同步到界面上（文字那一路画的时候才读，所以改完就生效）
function syncLabels() {
  if (coinLabel) coinLabel['文字'] = String(coin);
  if (priceLabel) priceLabel['文字'] = String(price);
}

// 等级 → 底座帧 / 角标帧
// 图集里 prop_bg_1..5 是底座，prop_bag_lv_bg_1..5 是等级角标
function levelFrames(level) {
  var lv = Math.floor(Number(level));
  if (!(lv >= 1)) lv = 1;
  if (lv > 5) lv = 5;

  return { 底座: 'prop_bg_' + lv, 角标: 'prop_bag_lv_bg_' + lv };
}

// 从卡池里抽 n 张不重复的
// 池子比 n 小就返回池子全部
function pickSome(n) {
  var out = [];
  var used = {};
  var guard = 0;

  if (!pool.length) return out;

  while (out.length < n && guard < 500) {
    guard++;

    var k = Math.floor(Math.random() * pool.length);
    if (used[k]) continue;
    used[k] = true;
    out.push(pool[k]);

    if (out.length >= pool.length) break;
  }

  return out;
}

// 把一张池子里的卡变成一个能画的对象
function makeCard(src) {
  var lv = levelFrames(src['等级']);

  return {
    名字: src['名字'],
    图: '道具',
    底座: lv['底座'],
    角标: lv['角标'],
    图标: src['图标'],
    等级: src['等级'],
    价格: src['价格'],
    伤害: src['伤害'],
    价格图: '银币',
    rect: null,
  };
}

// 重画卡牌：先删旧队列项，再给每张卡加一项
function paint() {
  var n;

  for (n = 0; n < items.length; n++) queue.remove(items[n]);
  items.length = 0;

  for (n = 0; n < cards.length && n < slots.length; n++) {
    var card = cards[n];
    var slot = slots[n];

    if (!card || !slot || !slot.rect) continue;

    // 卡牌画在卡位上，大小完全一样（底座是方图，卡位也是方的）
    card.rect = {
      x: slot.rect.x,
      y: slot.rect.y,
      w: slot.rect.w,
      h: slot.rect.h,
    };

    items.push(queue.add({
      层: queue.LAYER.ui,
      draw: (function (one) {
        return function (c) {
          ctx.drawCard(c, ctx, one, one.rect);
        };
      })(card),
    }));
  }
}

// 抽一批新卡并重画（不扣钱，扣钱是 refresh 的事）
function fill() {
  var picked = pickSome(slots.length);
  var n;

  cards = [];

  for (n = 0; n < picked.length; n++) cards.push(makeCard(picked[n]));

  paint();
}

// 点刷新：扣钱 → 涨价 → 重抽
function refresh() {
  if (coin < price) {
    console.log('[shop] 银币不够，还差 ' + (price - coin));
    return;
  }

  coin = coin - price;
  price = price + PRICE_STEP;

  fill();
  syncLabels();

  console.log('[shop] 刷新完成：银币 ' + coin + '，下次刷新 ' + price);
}

// ── 对外给后几步用（购买、卖掉要改银币、清空卡位）
function addCoin(n) {
  var v = Number(n);
  if (!isFinite(v)) return;
  coin = coin + v;
  syncLabels();
}

// 扣银币；不够就返回 false
function spend(n) {
  var v = Number(n);
  if (!isFinite(v) || coin < v) return false;

  coin = coin - v;
  syncLabels();
  return true;
}

// 清空某个卡位（买走 / 卖掉之后）
function clearSlot(index) {
  cards[index] = null;
  paint();
}

// 这个卡位上现在是什么（没有就 null）
function cardAt(index) {
  return cards[index] || null;
}

hooks.on('点击刷新', refresh);

// 开局先白给三张，不扣钱也不涨价
fill();
syncLabels();

console.log('[shop] 卡池 ' + pool.length + ' 张，银币 ' + coin + '，刷新价 ' + price +
  '，卡位 ' + slots.length + ' 个');

module.exports = {
  refresh: refresh,
  fill: fill,
  paint: paint,
  addCoin: addCoin,
  spend: spend,
  clearSlot: clearSlot,
  cardAt: cardAt,
  coin: function () { return coin; },
  price: function () { return price; },
  slots: slots,
};
