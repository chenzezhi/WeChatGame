'use strict';

/* ==================== 功能 ====================
 * 第 6 步 6 商店 —— 银币、刷新、卡牌、拖动、购买、卖掉。
 *
 * 卡牌是运行时造的对象，不进 data.rows：它没有布局，位置跟卡位走。
 * 画法只有一份：support/drawCard.js（底座 + 图标 + 角标 + 价格）
 * ==============================================*/

/* ==================== 约定 ====================
 * 事件名来自数据（点击刷新 / 点击卡槽 / 拖卡牌），这里只接反应
 * 拖动时只改卡牌自己的 rect，队列项的 draw 每次都读最新 rect，不用重建
 * 格子上的武器记在 gridWeapons：格号 → 卡（价格清零，画的时候就不画价格）
 * 垃圾桶只对"已经买下的"武器有用；商店里的卡拖过去不算
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var queue = require('../../../support/renderQueue.js');
var hitTest = require('../../../support/hitTest.js');
var drawFrameMod = require('../../../support/drawFrame.js');
var drawCardMod = require('../../../support/drawCard.js');
var screen = require('../../2/setCoordinateBase.js');
var ART = require('../../../../config/art.js');

// ── 数值
var COIN_START = 100;      // 初始银币
var PRICE_START = 15;      // 刷新初始价
var PRICE_STEP = 1;        // 每刷一次涨多少
var SLOT_COUNT = 3;        // 商店几个卡位
var SNAP_RATE = 0.75;      // 吸附范围：格子宽度的多少倍
var SELL_RATE = 0.8;       // 卖掉的回血比例

var scene = runtime.get('scene') || {};
var data = runtime.get('data') || {};
var objects = scene.objects || {};
var blocks = scene.blocks || [];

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
var cards = [];          // 卡位上的卡（null = 空）
var items = [];          // 卡牌对应的队列项
var drag = null;         // 正在拖的东西
var gridWeapons = [];    // 格号(1 起) → 卡

var slots = [];
var i;

for (i = 1; i <= SLOT_COUNT; i++) {
  if (objects['slot' + i]) slots.push(objects['slot' + i]);
}

var coinLabel = objects['余额'] || null;
var priceLabel = objects['刷新价格'] || null;
var trashBase = objects['垃圾桶底'] || null;

var pool = [];

for (i = 0; i < (data.rows || []).length; i++) {
  if (data.rows[i]['类型'] === 'card') pool.push(data.rows[i]);
}

// ── 小工具

// px 矩形 → 比例（命中判定只认比例）
function toRatio(r) {
  return {
    x: r.x / screen.screenW,
    y: r.y / screen.screenH,
    w: r.w / screen.screenW,
    h: r.h / screen.screenH,
  };
}

// 点的中心
function centerOf(r) {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

// 两个中心距离
function dist(a, b) {
  var dx = a.x - b.x;
  var dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// 数字同步到界面（文字那一路画的时候才读）
function syncLabels() {
  if (coinLabel) coinLabel['文字'] = String(coin);
  if (priceLabel) priceLabel['文字'] = String(price);
}

// 等级 → 底座帧 / 角标帧
// 底板颜色来自 config/art.js：1 青 / 2 绿 / 3 紫 / 4 金 / 5 红
// 等级不换模型，只换颜色（旧项目就是这么定的）
function levelFrames(level) {
  var lv = Math.floor(Number(level));
  if (!(lv >= 1)) lv = 1;
  if (lv > 5) lv = 5;
  return {
    底座: ART.bg[lv - 1] || ART.bg[0],
    角标: ART.lv + lv,
  };
}

// 池子里抽 n 张不重复的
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

// 池子里的一行 → 能画的卡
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

// ── 重画

// 卡牌：先删旧项，再给每张卡加一项
function paint() {
  var n;

  for (n = 0; n < items.length; n++) queue.remove(items[n]);
  items.length = 0;

  for (n = 0; n < cards.length && n < slots.length; n++) {
    var card = cards[n];
    var slot = slots[n];

    if (!card || !slot || !slot.rect) continue;

    // 正在拖的那张不要被拉回卡位
    var dragging = drag && drag.来源 === '商店' && drag.序号 === n;

    if (!dragging) {
      // 卡牌占满卡位，底部留一条给价格（价格画在卡外下方，见 drawCard）
      card.rect = {
        x: slot.rect.x,
        y: slot.rect.y,
        w: slot.rect.w,
        h: slot.rect.h * 0.84,
      };
    }

    items.push(queue.add({
      层: queue.LAYER.ui,
      draw: (function (one) {
        return function (c) {
          ctx.drawCard(c, ctx, one, one.rect);
        };
      })(card),
    }));
  }

  rebuildHit();
}

// 格子上的武器：一个常驻队列项，按状态画
function paintGridOnce() {
  queue.add({
    层: queue.LAYER.decor,
    draw: function (c) {
      for (var k = 1; k < gridWeapons.length; k++) {
        var w = gridWeapons[k];
        var b = blocks[k - 1];
        if (!w || !b) continue;

        ctx.drawCard(c, ctx, w, {
          x: screen.px(b.rect.x, 'x'),
          y: screen.px(b.rect.y, 'y'),
          w: screen.px(b.rect.w, 'x'),
          h: screen.px(b.rect.h, 'y'),
        });
      }
    },
  });
}

// 命中区重建：静态的（格子/按钮）+ 卡牌 + 格子武器
function rebuildHit() {
  hitTest.clear();

  var base = scene.clickable || [];
  var n;

  for (n = 0; n < base.length; n++) hitTest.register(base[n]);

  for (n = 0; n < cards.length; n++) {
    if (!cards[n] || !cards[n].rect) continue;
    hitTest.register({
      rect: toRatio(cards[n].rect),
      名字: '卡牌' + (n + 1),
      点击: '',
      拖动: '拖卡牌',
    });
  }

  for (n = 1; n < gridWeapons.length; n++) {
    if (!gridWeapons[n]) continue;
    var b = blocks[n - 1];
    if (!b) continue;
    hitTest.register({
      rect: b.rect,
      名字: '格子武器' + n,
      点击: '',
      拖动: '拖卡牌',
    });
  }
}

// ── 抽卡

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
}

// ── 银币

function addCoin(n) {
  var v = Number(n);
  if (!isFinite(v)) return;
  coin = coin + v;
  syncLabels();
}

function spend(n) {
  var v = Number(n);
  if (!isFinite(v) || coin < v) return false;
  coin = coin - v;
  syncLabels();
  return true;
}

// ── 拖动

// 按住：记住拖谁、按住点在卡里的相对位置（0~1）
function onPress(e) {
  var name = String(e.名字 || '');
  var card = null;
  var from = '';
  var idx = 0;

  if (name.indexOf('卡牌') === 0) {
    from = '商店';
    idx = Number(name.slice(2)) - 1;
    card = cards[idx] || null;
  } else if (name.indexOf('格子武器') === 0) {
    from = '格子';
    idx = Number(name.slice(4));
    card = gridWeapons[idx] || null;

    // 格子上的武器没有自己的 rect：从格子算一个出来，拖起来才有形状
    if (card) {
      var b = blocks[idx - 1];
      if (b && b.rect) {
        card.rect = {
          x: screen.px(b.rect.x, 'x'),
          y: screen.px(b.rect.y, 'y'),
          w: screen.px(b.rect.w, 'x'),
          h: screen.px(b.rect.h, 'y'),
        };
      }
    }
  }

  if (!card || !card.rect) return;

  var px = e.x * screen.screenW;
  var py = e.y * screen.screenH;

  drag = {
    来源: from,
    序号: idx,
    card: card,
    基准: { w: card.rect.w, h: card.rect.h },
    抓x: (px - card.rect.x) / (card.rect.w || 1),
    抓y: (py - card.rect.y) / (card.rect.h || 1),
  };
}

// 手指是不是在垃圾桶上
function overTrash(px, py) {
  if (!trashBase || !trashBase.rect) return false;

  var t = trashBase.rect;
  return px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h;
}

// 拖：卡牌跟着手指走；经过垃圾桶时缩小并上抬（art.js 的两个参数）
function onDragMove(e) {
  if (!drag || !drag.card) return;

  var px = e.x * screen.screenW;
  var py = e.y * screen.screenH;
  var hot = overTrash(px, py);
  var k = hot ? ART.trashShrink : 1;
  var w = drag.基准.w * k;
  var h = drag.基准.h * k;
  var lift = hot ? drag.基准.h * ART.trashLiftRatio : 0;

  setTrashHot(hot);

  drag.card.rect = {
    x: px - drag.抓x * w,
    y: py - drag.抓y * h - lift,
    w: w,
    h: h,
  };
}

// 最近的可吸附格子（没在范围内返回 0）
// x, y - 比例坐标
function nearestCell(x, y) {
  var best = 0;
  var bestD = 1e9;

  for (var k = 0; k < blocks.length; k++) {
    var b = blocks[k];
    if (!b || !b.rect) continue;

    var c = centerOf(b.rect);
    var d = dist({ x: x, y: y }, c);

    if (d < bestD) {
      bestD = d;
      best = k + 1;
    }
  }

  if (!best) return 0;

  // 吸附范围：格子宽度的 SNAP_RATE 倍（比例里直接比）
  var cellW = blocks[0].rect.w;
  if (bestD > cellW * SNAP_RATE) return 0;

  return best;
}

// 抬手：吸附 / 卖掉 / 回弹
function onRelease(e) {
  if (!drag || !drag.card) return;

  var d = drag;
  drag = null;

  var r = d.card.rect;
  var c = centerOf(toRatio(r));

  // 1 落在垃圾桶上：卖掉（只对格子上的武器有效）
  if (trashBase && trashBase.rect) {
    var tr = toRatio(trashBase.rect);

    if (c.x >= tr.x && c.x <= tr.x + tr.w && c.y >= tr.y && c.y <= tr.y + tr.h) {
      setTrashHot(false);

      if (d.来源 === '格子') {
        var back = Math.round(Number(d.card['价格'] || 0) * SELL_RATE);
        gridWeapons[d.序号] = null;
        addCoin(back);
        console.log('[shop] 卖掉 ' + d.card['名字'] + '，回 ' + back);
        paint();
      }

      return;
    }
  }

  setTrashHot(false);

  // 2 商店的卡：落在格子上 = 买下
  if (d.来源 === '商店') {
    var cell = nearestCell(c.x, c.y);

    if (cell && spend(d.card['价格'])) {
      var bought = {};

      for (var k in d.card) {
        if (Object.prototype.hasOwnProperty.call(d.card, k)) bought[k] = d.card[k];
      }

      bought['价格'] = 0;              // 放下就不显示价格了
      bought.rect = null;
      gridWeapons[cell] = bought;

      cards[d.序号] = null;
      console.log('[shop] 买下 ' + bought['名字'] + ' 放到格子 ' + cell +
        '，银币 ' + coin);
      paint();
      return;
    }
  }

  // 3 其它情况：回弹到原位
  if (d.来源 === '商店' && slots[d.序号] && slots[d.序号].rect) {
    d.card.rect = {
      x: slots[d.序号].rect.x,
      y: slots[d.序号].rect.y,
      w: slots[d.序号].rect.w,
      h: slots[d.序号].rect.h,
    };
    rebuildHit();
    return;
  }

  if (d.来源 === '格子') {
    d.card.rect = null;   // 格子武器的位置由 blocks 算，不用 rect
    rebuildHit();
  }
}

// 拖动时垃圾桶变红（换底座帧）
function setTrashHot(hot) {
  if (!trashBase) return;
  trashBase['帧'] = hot ? 'circleNoBg1' : 'circleOkBg1';
}

// 拖到垃圾桶上方就变红：每帧检查一次
function watchTrash() {
  if (!drag || !trashBase || !trashBase.rect) return;

  var c = centerOf(toRatio(drag.card.rect));
  var tr = toRatio(trashBase.rect);
  var inside = c.x >= tr.x && c.x <= tr.x + tr.w && c.y >= tr.y && c.y <= tr.y + tr.h;

  setTrashHot(inside);
}

// ── 接口

function cardAt(index) {
  return cards[index] || null;
}

function gridWeapon(cell) {
  return gridWeapons[cell] || null;
}

// ── 接线

hooks.on('点击刷新', refresh);
hooks.on('按下', onPress);
hooks.on('拖卡牌', onDragMove);
hooks.on('抬起', onRelease);
hooks.on('取消', onRelease);


// 开局：白给三张，不扣钱
fill();
paintGridOnce();
syncLabels();
setTrashHot(false);

console.log('[shop] 卡池 ' + pool.length + ' 张，银币 ' + coin + '，刷新价 ' + price);

// 重开：银币、刷新价、卡牌、格子上的武器全部重置
function reset() {
  coin = COIN_START;
  price = PRICE_START;
  gridWeapons = [];
  drag = null;
  fill();
  syncLabels();
  setTrashHot(false);
}

module.exports = {
  reset: reset,
  rebuildHit: rebuildHit,
  refresh: refresh,
  fill: fill,
  paint: paint,
  addCoin: addCoin,
  spend: spend,
  cardAt: cardAt,
  gridWeapon: gridWeapon,
  coin: function () { return coin; },
  price: function () { return price; },
  slots: slots,
};
