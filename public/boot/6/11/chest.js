'use strict';

/* ==================== 功能 ====================
 * 第 6 步 11 宝箱抽奖 —— 点「抽奖」把三个卡位变成三个宝箱，买一个开三张卡。
 *
 * 规则照旧项目 battle.js：
 *   宝箱按价格分三档（combat.js 的 chests），每档有自己的等级权重
 *   付钱后滚动 1400ms → 亮三张 → 三张同名同等级算豹子，赔 2 倍价钱
 * ==============================================*/

/* ==================== 约定 ====================
 * 状态：off → chests → rolling → result（豹子那一下也算 result 的一种）
 * 卡位上的卡由 6/6 的 setSlotCard 写，这里只管"什么时候写什么"
 * 抽奖期间点卡位 = 买对应那个宝箱；抽出来的卡可以直接拖走（走 6/6 的拖动）
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var queue = require('../../../support/renderQueue.js');
var tick = require('../../../support/tick.js');
var screen = require('../../2/setCoordinateBase.js');
var play = require('../6/play.js');
var COMBAT = require('../../../../config/combat.js');

var scene = runtime.get('scene') || {};
var objects = scene.objects || {};
var data = runtime.get('data') || {};
var rows = data.rows || [];

var mode = 'off';        // off / chests / rolling / result
var rollT = 0;
var tickT = 0;
var chestIndex = -1;
var preview = [null, null, null];
var results = [null, null, null];

var slots = play.slots || [];
var chests = COMBAT.chests || [];

// ── 武器池（抽奖用）
var weaponNames = play.weaponNames || [];

// 名字 + 等级 → 能不能抽到
function pickName() {
  if (!weaponNames.length) return 'arrow';
  return weaponNames[Math.floor(Math.random() * weaponNames.length)];
}

function pickLevel(weights) {
  var w = weights || [70, 25, 5, 0];
  var total = 0;
  var n;

  for (n = 0; n < w.length; n++) total += Number(w[n]) || 0;
  if (!(total > 0)) return 1;

  var r = Math.random() * total;

  for (n = 0; n < w.length; n++) {
    r -= Number(w[n]) || 0;
    if (r <= 0) return n + 1;
  }

  return 1;
}

// 抽三张
function rollThree(weights) {
  var out = [];
  var n;

  for (n = 0; n < 3; n++) out.push({ 名字: pickName(), 等级: pickLevel(weights) });

  return out;
}

// ── 状态切换

function enterChests() {
  if (mode !== 'off') return;

  mode = 'chests';
  chestIndex = -1;

  console.log('[chest] 进入宝箱模式');
}

function exitChests() {
  if (mode === 'off') return;

  mode = 'off';
  rollT = 0;
  preview = [null, null, null];
  results = [null, null, null];

  // 退出时把卡位恢复成商店（重新抽一批）
  if (play.reset) {
    // reset 会把银币也重置，这里不能调它；只补一批卡
  }
  if (play.refresh) play.refresh;

  console.log('[chest] 退出宝箱模式');
}

function buyChest(index) {
  var chest = chests[index];
  if (!chest) return;

  if (!play.spend(chest.price)) {
    console.log('[chest] 银币不够，' + chest.label + ' 要 ' + chest.price);
    return;
  }

  chestIndex = index;
  mode = 'rolling';
  rollT = 0;
  tickT = 0;

  preview = rollThree(chest.weights);
  results = rollThree(chest.weights);

  console.log('[chest] 买 ' + chest.label + '，扣 ' + chest.price);
}

function finishRoll() {
  var chest = chests[chestIndex] || { price: 0, label: '' };
  var same = results[0] && results[1] && results[2] &&
    results[0]['名字'] === results[1]['名字'] && results[1]['名字'] === results[2]['名字'] &&
    results[0]['等级'] === results[1]['等级'] && results[1]['等级'] === results[2]['等级'];

  var n;

  if (same) {
    // 豹子：不给卡，赔 2 倍价钱
    var back = Math.round(chest.price * 2);
    play.addCoin(back);
    mode = 'result';

    for (n = 0; n < 3; n++) {
      // 空卡位
      preview[n] = null;
    }

    console.log('[chest] 豹子！赔 ' + back);
    return;
  }

  mode = 'result';

  for (n = 0; n < 3; n++) {
    // 抽到的卡直接放到卡位上，价格 0（已经付过钱）
    if (results[n]) play.setSlotCard(n, results[n]['名字'], results[n]['等级'], 0);
  }

  console.log('[chest] 开奖：' + results.map(function (r) {
    return r ? r['名字'] + r['等级'] : '空';
  }).join('，'));
}

// ── 每帧

tick.on(function (dt) {
  if (mode === 'rolling') {
    rollT += dt;
    tickT += dt;

    // 每 70ms 换一次预览（滚动效果）
    if (tickT >= 70) {
      tickT = 0;
      preview = rollThree(chests[chestIndex] ? chests[chestIndex].weights : null);
    }

    if (rollT >= (COMBAT.gachaRollMs || 1400)) finishRoll();
  }
});

// ── 绘制：只在宝箱模式画（画在卡牌上面一层）

function draw(c) {
  if (mode === 'off') return;
  if (!slots.length) return;

  var n;

  for (n = 0; n < slots.length && n < 3; n++) {
    var slot = slots[n];
    if (!slot || !slot.rect) continue;

    var r = slot.rect;

    // 半透明压一层，把原来的卡盖住
    c.save();
    c.fillStyle = 'rgba(20,14,8,0.78)';
    c.fillRect(r.x, r.y, r.w, r.h);

    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffe9c0';

    if (mode === 'chests') {
      var chest = chests[n];

      if (chest) {
        c.font = 'bold ' + Math.round(r.h * 0.2) + 'px sans-serif';
        c.fillText(chest.label, r.x + r.w / 2, r.y + r.h * 0.35);

        c.font = 'bold ' + Math.round(r.h * 0.16) + 'px sans-serif';
        c.fillStyle = '#ffd27f';
        c.fillText(chest.price + ' 银币', r.x + r.w / 2, r.y + r.h * 0.62);

        c.font = Math.round(r.h * 0.11) + 'px sans-serif';
        c.fillStyle = '#c9b79a';
        c.fillText('点一下开', r.x + r.w / 2, r.y + r.h * 0.82);
      }
    } else {
      var card = preview[n];

      c.font = 'bold ' + Math.round(r.h * 0.18) + 'px sans-serif';
      c.fillStyle = '#ffe9c0';
      c.fillText(card ? card['名字'] + ' ' + card['等级'] + '级' : '…',
        r.x + r.w / 2, r.y + r.h / 2);
    }

    c.restore();
  }
}

// ── 接线

hooks.on('点击抽奖', function () {
  if (mode === 'off') enterChests();
  else exitChests();
});

// 点卡位：宝箱模式下 = 买宝箱
hooks.on('点击卡槽', function (e) {
  if (mode !== 'chests') return;

  var name = String(e.名字 || '');
  var index = Number(name.replace('slot', '')) - 1;

  if (index >= 0) buyChest(index);
});

// 进战斗先退出宝箱模式
hooks.on('点击开始战斗', function () {
  if (mode !== 'off') exitChests();
});

queue.add({ 层: queue.LAYER.ui + 2, draw: draw });

console.log('[chest] 宝箱 ' + chests.length + ' 档，武器 ' + weaponNames.length + ' 种');

module.exports = {
  mode: function () { return mode; },
  enter: enterChests,
  exit: exitChests,
};
