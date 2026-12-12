'use strict';

/* ==================== 功能 ====================
 * 第 6 步 6 商店 —— 银币、刷新、抽卡、拖动买卡、合成、卖掉。
 *
 * 规则照旧项目 test/public/core/battle.js 的商店部分：
 *   抽卡按武器权重 → 等级按"你棋盘上有几张该等级"解锁
 *   拖到空格 = 买下；拖到同名同级 = 合成升级；拖到垃圾桶 = 卖 80%
 * ==============================================*/

/* ==================== 约定 ====================
 * 卡牌对象只活在内存里：位置跟卡位走，不进 data.rows
 * 画法只有一份：support/drawCard.js
 * 数据里只有"事件名"，这里只接反应
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var queue = require('../../../support/renderQueue.js');
var hitTest = require('../../../support/hitTest.js');
var drawFrameMod = require('../../../support/drawFrame.js');
var drawCardMod = require('../../../support/drawCard.js');
var screen = require('../../2/setCoordinateBase.js');
var ART = require('../../../../config/art.js');
var world = require('../../../support/world.js');
var COMBAT = require('../../../../config/combat.js');

var scene = runtime.get('scene') || {};
var data = runtime.get('data') || {};
var objects = scene.objects || {};
var blocks = scene.blocks || [];
var rows = data.rows || [];

var ctx = {
  assets: runtime.get('assets') || {},
  frames: data.frames || {},
  queue: queue,
  drawFrame: drawFrameMod.drawFrame,
  drawCard: drawCardMod.drawCard,
};

// ── 状态
var coins = COMBAT.coins;        // 初始银币
var refreshCount = 0;            // 刷了几次（刷价用）
var slots = [];                  // 商店三个卡位的对象
var shopCards = [];              // 卡位上的卡（null = 空）
var items = [];                  // 卡牌对应的队列项
var drag = null;                 // 正在拖的
var gridWeapons = [];            // 格号(1 起) → { 名字, 等级, def }

var i;

for (i = 1; i <= 3; i++) {
  if (objects['slot' + i]) slots.push(objects['slot' + i]);
}

var coinLabel = objects['余额'] || null;
var priceLabel = objects['刷新价格'] || null;
var trashBase = objects['垃圾桶底'] || null;

// ── 查表

// 武器表：名字 → { 等级: 行 }
var weapons = {};

for (i = 0; i < rows.length; i++) {
  if (rows[i]['类型'] !== 'weapon') continue;
  var wn = rows[i]['名字'];
  if (!weapons[wn]) weapons[wn] = {};
  weapons[wn][Math.floor(Number(rows[i]['等级']) || 1)] = rows[i];
}

// 名字顺序（抽卡权重按名字）
var weaponNames = [];

for (i = 0; i < rows.length; i++) {
  if (rows[i]['类型'] !== 'weapon') continue;
  if (weaponNames.indexOf(rows[i]['名字']) < 0) weaponNames.push(rows[i]['名字']);
}

function weaponDef(name, level) {
  var byLevel = weapons[name];
  if (!byLevel) return null;
  return byLevel[Math.floor(Number(level) || 1)] || null;
}

// ── 小工具

function toRatio(r) {
  return {
    x: r.x / screen.screenW,
    y: r.y / screen.screenH,
    w: r.w / screen.screenW,
    h: r.h / screen.screenH,
  };
}

function centerOf(r) {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function dist(a, b) {
  var dx = a.x - b.x;
  var dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function syncLabels() {
  if (coinLabel) coinLabel['文字'] = String(coins);
  if (priceLabel) priceLabel['文字'] = String(refreshPrice());
}

// ── 抽卡

// 权重随机：一个名字
function pickWeapon() {
  var total = 0;
  var n;

  for (n = 0; n < weaponNames.length; n++) {
    total += Number(COMBAT.weaponWeights[weaponNames[n]] || 1);
  }

  var r = Math.random() * total;

  for (n = 0; n < weaponNames.length; n++) {
    r -= Number(COMBAT.weaponWeights[weaponNames[n]] || 1);
    if (r <= 0) return weaponNames[n];
  }

  return weaponNames[0];
}

// 棋盘上每个等级有几张（决定商店能刷出几级）
function levelCounts() {
  var out = [0, 0, 0, 0, 0];
  var n;

  for (n = 1; n < gridWeapons.length; n++) {
    var g = gridWeapons[n];
    if (!g) continue;

    var lv = Math.floor(Number(g['等级']) || 1);
    if (lv >= 1 && lv <= 5) out[lv - 1]++;
  }

  return out;
}

// 商店等级权重：1 级恒 100，2~4 级按解锁，5 级永不刷
function shopLevelWeights() {
  var counts = levelCounts();
  var rate = COMBAT.levelUnlockRate || [0, 4, 3, 2, 1];
  var cap = COMBAT.levelWeightCap || 80;
  var w = [100, 0, 0, 0, 0];
  var lv;

  for (lv = 2; lv <= 4; lv++) {
    w[lv - 1] = Math.min(cap, counts[lv - 1] * (rate[lv - 1] || 0));
  }

  w[4] = 0;
  return w;
}

// 按权重抽一个等级（下标 0 = 1 级）
function pickLevelBy(weights) {
  var total = 0;
  var n;

  for (n = 0; n < weights.length; n++) total += Number(weights[n]) || 0;
  if (!(total > 0)) return 1;

  var r = Math.random() * total;

  for (n = 0; n < weights.length; n++) {
    r -= Number(weights[n]) || 0;
    if (r <= 0) return n + 1;
  }

  return 1;
}

// 商店价格：2 级以上加价
function shopPrice(def) {
  var cost = Number(def['价格']) || 0;
  if (Number(def['等级']) <= 1) return cost;
  return Math.round(cost * (COMBAT.buyMarkup || 1.2));
}

// 卖掉返多少
function sellPrice(def) {
  return Math.round((Number(def['价格']) || 0) * (COMBAT.sellRatio || 0.8));
}

// 刷新价
function refreshPrice() {
  return (COMBAT.refreshCostBase || 15) + refreshCount * (COMBAT.refreshCostStep || 1);
}

// ── 造卡 / 画卡

// 一行武器表 → 能画的卡
function makeCard(name, level) {
  var def = weaponDef(name, level);
  if (!def) return null;

  return {
    名字: name,
    等级: def['等级'],
    形状: def['形状'],
    def: def,
    价格: shopPrice(def),
    sold: false,
    rect: null,
  };
}

// 卡牌要画的三个帧（底板 / 图标 / 角标）
function artOf(card) {
  var lv = Math.max(1, Math.min(5, Math.floor(Number(card['等级']) || 1)));

  return {
    图: '道具',
    底座: ART.bg[lv - 1] || ART.bg[0],
    图标: ART.icon[card['形状']] || '',
    角标: ART.lv + lv,
    等级: lv,
    价格: card['价格'],
    价格图: '银币',
  };
}

// 重画卡牌
function paint() {
  var n;

  for (n = 0; n < items.length; n++) queue.remove(items[n]);
  items.length = 0;

  for (n = 0; n < shopCards.length && n < slots.length; n++) {
    var card = shopCards[n];
    var slot = slots[n];

    if (!card || card.sold || !slot || !slot.rect) continue;

    var dragging = drag && drag.来源 === '商店' && drag.序号 === n;

    if (!dragging) {
      // 卡牌占满卡位；价格由 drawCard 画在卡位**外面**下方，不跟图标抢地方
      card.rect = {
        x: slot.rect.x,
        y: slot.rect.y,
        w: slot.rect.w,
        h: slot.rect.h,
      };
    }

    items.push(queue.add({
      层: queue.LAYER.ui,
      draw: (function (one) {
        var a = artOf(one);

        return function (c) {
          if (runtime.get('战斗进行中')) return;
          ctx.drawCard(c, ctx, a, one.rect);
        };
      })(card),
    }));
  }

  rebuildHit();
}

// 格子上的武器：一个常驻项
function paintGridOnce() {
  queue.add({
    层: queue.LAYER.decor,
    draw: function (c) {
      var opened = world.begin(c);   // 格子上的武器跟棋盘一起缩放

      for (var k = 1; k < gridWeapons.length; k++) {
        var g = gridWeapons[k];
        var b = blocks[k - 1];

        if (!g || !b) continue;

        var a = artOf({ 等级: g['等级'], 形状: g['形状'], 价格: 0 });

        ctx.drawCard(c, ctx, a, {
          x: screen.px(b.rect.x, 'x'),
          y: screen.px(b.rect.y, 'y'),
          w: screen.px(b.rect.w, 'x'),
          h: screen.px(b.rect.h, 'y'),
        });
      }

      world.end(c, opened);
    },
  });
}

// 命中区：静态 + 商店卡 + 格子武器
// 名字 → 是不是商店那一组（战斗中要整块不参与命中）
var shopNames = {};

for (i = 0; i < rows.length; i++) {
  if (rows[i]['组'] === '商店' && rows[i]['名字']) shopNames[rows[i]['名字']] = true;
}

function rebuildHit() {
  hitTest.clear();

  var inBattle = !!runtime.get('战斗进行中');
  var base = scene.clickable || [];
  var n;

  for (n = 0; n < base.length; n++) {
    if (inBattle && shopNames[base[n]['名字']]) continue;
    hitTest.register(base[n]);
  }

  for (n = 0; n < shopCards.length; n++) {
    var card = shopCards[n];
    if (!card || card.sold || !card.rect) continue;

    hitTest.register({
      rect: toRatio(card.rect),
      名字: '卡牌' + (n + 1),
      点击: '',
      拖动: '拖卡牌',
    });
  }

  for (n = 1; n < gridWeapons.length; n++) {
    if (!gridWeapons[n]) continue;

    var b = blocks[n - 1];
    if (!b) continue;

    hitTest.register({ rect: b.rect, 名字: '格子武器' + n, 点击: '', 拖动: '拖卡牌' });
  }
}

// ── 商店

function fillShop() {
  var n;
  var w = shopLevelWeights();

  for (n = 0; n < slots.length; n++) {
    var name = pickWeapon();
    var level = pickLevelBy(w);

    shopCards[n] = makeCard(name, level);
  }

  paint();
}

function refresh() {
  var cost = refreshPrice();

  if (coins < cost) {
    console.log('[shop] 银币不够，还差 ' + (cost - coins));
    return false;
  }

  coins -= cost;
  refreshCount += 1;

  fillShop();
  syncLabels();

  console.log('[shop] 刷新：花 ' + cost + '，剩 ' + coins + '，下次 ' + refreshPrice());
  return true;
}

// ── 买 / 合成 / 卖

// 把卡放到格子：空格买下；同名同级则升级
function placeOnCell(slotIndex, cell) {
  var card = shopCards[slotIndex];
  if (!card) return false;

  var have = gridWeapons[cell];
  var targetLevel = card['等级'];
  var price = card['价格'];

  if (have) {
    // 合成：同名、同级、没满级
    if (have['名字'] !== card['名字']) return false;
    if (Number(have['等级']) !== Number(card['等级'])) return false;
    if (Number(have['等级']) >= (COMBAT.maxLevel || 5)) return false;

    targetLevel = Number(have['等级']) + 1;
    price = 0;                       // 合成不再收钱（钱在买下时已付）
  }

  var def = weaponDef(card['名字'], targetLevel);
  if (!def) return false;

  if (!have) {
    if (coins < price) return false;
    coins -= price;
  }

  gridWeapons[cell] = {
    名字: card['名字'],
    等级: targetLevel,
    形状: def['形状'],
    def: def,
  };

  card.sold = true;                  // 卡位空出来

  syncLabels();
  paint();
  hooks.emit('买下', cell);

  console.log('[shop] ' + card['名字'] + ' → 格子 ' + cell + '，等级 ' + targetLevel +
    '，银币 ' + coins);
  return true;
}

// 卖掉格子上的武器
function sellCell(cell) {
  var g = gridWeapons[cell];
  if (!g) return 0;

  var back = sellPrice(g['def']);

  gridWeapons[cell] = null;
  coins += back;
  syncLabels();
  rebuildHit();

  console.log('[shop] 卖掉 ' + g['名字'] + ' 返 ' + back + '，银币 ' + coins);
  return back;
}

// ── 拖动

function onPress(e) {
  var name = String(e.名字 || '');
  var card = null;
  var from = '';
  var idx = 0;

  if (name.indexOf('卡牌') === 0) {
    from = '商店';
    idx = Number(name.slice(2)) - 1;
    card = shopCards[idx] || null;
  } else if (name.indexOf('格子武器') === 0) {
    from = '格子';
    idx = Number(name.slice(4));
    card = gridWeapons[idx] || null;

    if (card) {
      var b = blocks[idx - 1];
      if (b && b.rect) {
        card.rect = {
          x: screen.px(b.rect.x, 'x'),
          y: screen.px(b.rect.y, 'y'),
          w: screen.px(b.rect.w, 'x'),
          h: screen.px(b.rect.h, 'y'),
        };
        card['价格'] = 0;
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

function overTrash(px, py) {
  if (!trashBase || !trashBase.rect) return false;

  var t = trashBase.rect;
  return px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h;
}

// 悬停反馈：换垃圾桶图标的帧（recycle_1 常态 / recycle2 悬停），两个都是图集里真有的
function setTrashHot(hot) {
  var icon = objects['垃圾桶图标'];
  if (!icon) return;
  icon['帧'] = hot ? 'recycle2' : 'recycle_1';
}

function onDragMove(e) {
  if (!drag || !drag.card) return;

  var px = e.x * screen.screenW;
  var py = e.y * screen.screenH;
  var hot = overTrash(px, py);
  var k = hot ? (ART.trashShrink || 0.55) : 1;
  var w = drag.基准.w * k;
  var h = drag.基准.h * k;
  var lift = hot ? drag.基准.h * (ART.trashLiftRatio || 0.75) : 0;

  setTrashHot(hot);

  drag.card.rect = {
    x: px - drag.抓x * w,
    y: py - drag.抓y * h - lift,
    w: w,
    h: h,
  };
}

// 最近的格子（比例坐标；超出吸附范围返回 0）
function nearestCell(x, y) {
  var best = 0;
  var bestD = 1e9;
  var k;

  for (k = 0; k < blocks.length; k++) {
    var b = blocks[k];
    if (!b || !b.rect) continue;

    var d = dist({ x: x, y: y }, centerOf(b.rect));
    if (d < bestD) {
      bestD = d;
      best = k + 1;
    }
  }

  if (!best) return 0;

  var cellW = blocks[0].rect.w;
  if (bestD > cellW * 0.75) return 0;

  return best;
}

function onRelease(e) {
  if (!drag || !drag.card) return;

  var d = drag;
  drag = null;

  var c = centerOf(toRatio(d.card.rect));

  // 1 垃圾桶：只对格子上的武器有用
  if (overTrash(c.x * screen.screenW, c.y * screen.screenH)) {
    setTrashHot(false);

    if (d.来源 === '格子') {
      sellCell(d.序号);
      d.card.rect = null;
    }

    return;
  }

  setTrashHot(false);

  // 2 商店的卡 → 格子（买下 / 合成）
  if (d.来源 === '商店') {
    var cell = nearestCell(c.x, c.y);

    if (cell && placeOnCell(d.序号, cell)) return;

    // 回卡位
    if (slots[d.序号] && slots[d.序号].rect) {
      d.card.rect = {
        x: slots[d.序号].rect.x,
        y: slots[d.序号].rect.y,
        w: slots[d.序号].rect.w,
        h: slots[d.序号].rect.h,
      };
    }

    rebuildHit();
    return;
  }

  // 3 格子武器 → 拖到别的格子（移动或合成）
  if (d.来源 === '格子') {
    var to = nearestCell(c.x, c.y);

    if (to && to !== d.序号) {
      var from = d.序号;
      var src = gridWeapons[from];
      var dst = gridWeapons[to];

      if (src && !dst) {
        gridWeapons[to] = src;
        gridWeapons[from] = null;
      } else if (src && dst && dst['名字'] === src['名字'] &&
                 Number(dst['等级']) === Number(src['等级']) &&
                 Number(dst['等级']) < (COMBAT.maxLevel || 5)) {
        var up = weaponDef(src['名字'], Number(src['等级']) + 1);

        if (up) {
          gridWeapons[to] = {
            名字: src['名字'],
            等级: Number(src['等级']) + 1,
            形状: up['形状'],
            def: up,
          };
          gridWeapons[from] = null;
        }
      }
    }

    d.card.rect = null;
    rebuildHit();
  }
}

// ── 重开

function reset() {
  coins = COMBAT.coins;
  refreshCount = 0;
  gridWeapons = [];
  drag = null;
  fillShop();
  syncLabels();
  setTrashHot(false);
}

function gridWeapon(cell) {
  return gridWeapons[cell] || null;
}

// 往某个卡位上直接放一张卡（抽奖用）
// index - 0~2；price 传 0 表示这张是白给的
function setSlotCard(index, name, level, price) {
  if (index < 0 || index >= shopCards.length) return false;

  var card = makeCard(name, level);
  if (!card) return false;

  card['价格'] = (price === undefined || price === null) ? card['价格'] : price;
  shopCards[index] = card;
  paint();
  return true;
}

// 卡位上的卡名/等级（抽奖判定豹子要用）
function slotInfo(index) {
  var card = shopCards[index];
  if (!card || card.sold) return null;
  return { 名字: card['名字'], 等级: card['等级'] };
}

// ── 接线

hooks.on('点击刷新', refresh);
hooks.on('按下', onPress);
hooks.on('拖卡牌', onDragMove);
hooks.on('抬起', onRelease);
hooks.on('取消', onRelease);

fillShop();
paintGridOnce();
syncLabels();
setTrashHot(false);

console.log('[shop] 武器 ' + weaponNames.length + ' 类，银币 ' + coins +
  '，刷新价 ' + refreshPrice());

module.exports = {
  reset: reset,
  rebuildHit: rebuildHit,
  refresh: refresh,
  paint: paint,
  addCoin: function (n) { coins += Number(n) || 0; syncLabels(); },
  spend: function (n) {
    var v = Number(n) || 0;
    if (coins < v) return false;
    coins -= v;
    syncLabels();
    return true;
  },
  coin: function () { return coins; },
  price: refreshPrice,
  gridWeapon: gridWeapon,
  setSlotCard: setSlotCard,
  slotInfo: slotInfo,
  weaponNames: weaponNames,
  slots: slots,
};
