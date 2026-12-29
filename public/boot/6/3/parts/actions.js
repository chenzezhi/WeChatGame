'use strict';

/* ==================== 功能 ====================
 * 动作表 —— 接线表里 do 写到的那些事（grab / follow / place / shoot / refresh / battleStart / waveClear）。
 *
 * 怎么用：wireEvents.wire(rules, { assets, actions: require('./parts/actions.js') })
 * 约定：每个动作 = function (rule, ctx) → 收到事件时跑的 function (arg)；
 *       不认识事件名（那是接线表的事），只做"被叫到就干这件事"。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var hooks = require('../../../../support/hooks.js');
var ratioToPx = require('../../../../support/ratioToPx.js');
var pickCell = require('../../../../support/pickCell.js');
var viewZoom = require('../../../../support/viewZoom.js');
var rowUtil = require('./rowUtil.js');
var cellCards = require('./cellCards.js');
var cardStats = require('./cardStats.js');
var dragInfo = require('./dragInfo.js');
var sellCard = require('./sellCard.js');
var mergeCards = require('./mergeCards.js');
var monsters = require('./monsters.js');
var shoot = require('./shoot.js');
var dragCards = require('./dragCards.js');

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

  if (!pool.length) throw new Error('[scene] pool is empty');

  for (n = 0; n < cards.length; n++) {
    cards[n].weapon = pool[Math.floor(Math.random() * pool.length)];
    cards[n].level = 1;
    cardStats.sync(cards[n].slot);
  }
}

// 商店整块放回队列（战后回到战前界面用）；已经在队列里的不重复加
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
  // 按下：抓住这一组（开始拖）
  grab: function () {
    return function (arg) {
      var s = state.dragOf[arg.name];
      if (!s) return;

      state.dragging = s;
      state.drags[s].start(ratioToPx.px(arg.x, 'x'), ratioToPx.px(arg.y, 'y'));

      dragCards.raise(s);
      dragInfo.show(s);
    };
  },

  // 拖动：跟手
  follow: function () {
    return function (arg) {
      if (!state.dragging) return;
      state.drags[state.dragging].move(ratioToPx.px(arg.x, 'x'), ratioToPx.px(arg.y, 'y'));
    };
  },

  // 松手：落点决定结果（商店卡买下 / 格子上的卡移动或互换 / 外面回原位）
  place: function () {
    return function (arg) {
      if (!state.dragging) return;

      var s = state.dragging;
      state.dragging = null;

      // 先复位：后面按原样算相对位置和落点
      state.drags[s].end();
      dragCards.lower(s);
      dragInfo.hide();

      var point = { x: ratioToPx.px(arg.x, 'x'), y: ratioToPx.px(arg.y, 'y') };

      // 落到垃圾桶：格子上的卡卖掉（商店卡不管）
      if (sellCard.hit(point)) {
        if (state.kindOf[s] === 'cell') sellCard.sell(state.cardById[s]);
        return;
      }

      var cell = pickCell.at(point, state.cells);
      if (!cell) return;

      var idx = state.cells.indexOf(cell);
      if (idx < 0) return;

      var other = state.placed[idx] || null;

      // 来源是商店卡：格子空着就买下；被占且同名同级还能升级 → 买下并合成
      if (state.kindOf[s] === 'shop') {
        if (!other) {
          cellCards.buy(s, idx);
          return;
        }

        if (mergeCards.tryMergeInto(cardStats.slotWeapon(s), other)) {
          cellCards.pay(s);
          dragCards.refreshSpots();
          hooks.emit('sound.play', 'place');
        }

        return;
      }

      // 来源是格子上的卡：空格移过去 / 有卡互换 / 放回原格
      var card = state.cardById[s];
      var src = card.cellIndex;

      if (idx === src) {
        cellCards.layout(card, cell.rect);
        return;
      }

      if (other) {
        // 同名同级 → 合成升一级（合不了就互换）
        if (mergeCards.tryMerge(card, other)) {
          dragCards.refreshSpots();
          hooks.emit('sound.play', 'place');
          return;
        }

        state.placed[idx] = card;
        state.placed[src] = other;
        card.cellIndex = idx;
        other.cellIndex = src;
        cellCards.layout(card, state.cells[idx].rect);
        cellCards.layout(other, state.cells[src].rect);
      } else {
        delete state.placed[src];
        state.placed[idx] = card;
        card.cellIndex = idx;
        cellCards.layout(card, cell.rect);
      }

      dragCards.refreshSpots();
      hooks.emit('sound.play', 'place');

      // 诊断：挪到哪一格、格子 vs 卡第一块（一行短）
      var cc = cell.rect;
      var k0 = card.rects[0];

      console.log('[scene] move c' + (idx + 1) +
        ' cell ' + Math.round(cc.x) + ',' + Math.round(cc.y) + ' ' + Math.round(cc.w) + 'x' + Math.round(cc.h) +
        ' p0 ' + Math.round(k0.x) + ',' + Math.round(k0.y) + ' ' + Math.round(k0.w) + 'x' + Math.round(k0.h));
    };
  },

  // 开火：参数 = 人物到的格子编号
  shoot: function () {
    return function (cellNo) {
      shoot.fire(cellNo);
    };
  },

  // 点击：按命中项找到那一行，行里写了 tap 就把那个事件发出去
  tap: function () {
    return function (arg) {
      var row = state.rowOf[arg && arg.name];
      if (!row || !row.tap) return;

      hooks.emit(row.tap, arg.name);
    };
  },

  // 刷新：扣银币 → 刷新价 +1 → 三张卡换新（可重复）→ 补回被买空的卡位
  refresh: function () {
    return function () {
      var wallet = rowUtil.roleRow('wallet');
      var price = rowUtil.roleRow('refreshPrice');

      wallet.text = String(Number(wallet.text) - Number(price.text));
      price.text = String(Number(price.text) + 1);

      rerollCards();

      // 被买空的卡位：把整组（底座 / 卡 / 角标 / 银币 / 价格）放回队列
      for (var s in state.clearedSlots) {
        if (!state.clearedSlots[s]) continue;

        var names = state.bySlotNames[s] || [];
        for (var n = 0; n < names.length; n++) {
          var item = state.itemsByName[names[n]];
          if (item) queue.add(item);
        }

        state.clearedSlots[s] = false;
      }

      hooks.emit('sound.play', 'place');

      console.log('[scene] refresh -> wallet ' + wallet.text + ', price ' + price.text);
    };
  },

  // 开始战斗：缩战场（倍数取 role: battle 那行的 zoom）→ 藏起商店（part: 'shop' 的行）
  battleStart: function () {
    return function () {
      var battle = rowUtil.roleRow('battle');

      viewZoom.set(battle.zoom);

      for (var r = 0; r < state.rows.length; r++) {
        var row = state.rows[r];
        if (row.part !== 'shop' || !row.name) continue;

        var item = state.itemsByName[row.name];
        if (item) queue.remove(item);
      }

      // 记下波次文字的原文（清波后改回去）
      if (state.waveLabel === null) state.waveLabel = rowUtil.roleRow('wave').text;

      monsters.startWave(1);

      console.log('[scene] battle start, zoom ' + viewZoom.get());
    };
  },

  // 清完一波：缩回原样 → 商店整块回来 → 三张卡换新（免费）
  waveClear: function () {
    return function () {
      viewZoom.reset();
      restoreShop();
      rerollCards();
      rowUtil.roleRow('wave').text = state.waveLabel;

      hooks.emit('sound.play', 'place');

      console.log('[scene] wave clear -> shop back, zoom ' + viewZoom.get());
    };
  },

  // 松手直接回原位（不买）
  drop: function () {
    return function () {
      if (!state.dragging) return;

      var s = state.dragging;
      state.dragging = null;

      state.drags[s].end();
      dragCards.lower(s);
      dragInfo.hide();
    };
  },
};
