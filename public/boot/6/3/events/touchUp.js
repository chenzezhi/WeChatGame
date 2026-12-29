'use strict';

/* ==================== 功能 ====================
 * 事件 touch.up —— 松手：落点决定结果。
 *
 * 怎么用：events/index.js 里按顺序 require 一次。
 * 约定：垃圾桶 → 格子上的卡卖掉；格子 → 商店卡买下（被占就试着合成）/ 格子卡移动或互换或合成；
 *       哪都不落 → 回原位；层号和拖动提示在这之前先复位。
 * ==============================================*/

var state = require('../parts/state.js');
var hooks = require('../../../../support/hooks.js');
var ratioToPx = require('../../../../support/ratioToPx.js');
var pickCell = require('../../../../support/pickCell.js');
var cellCards = require('../parts/cellCards.js');
var cardStats = require('../parts/cardStats.js');
var mergeCards = require('../parts/mergeCards.js');
var sellCard = require('../parts/sellCard.js');
var dragCards = require('../parts/dragCards.js');
var dragInfo = require('../parts/dragInfo.js');

module.exports = {
  rules: [
    { on: 'touch.up', do: 'place' },
  ],

  actions: {
    // 松手：落点决定结果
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
  },
};
