'use strict';

/* ==================== 功能 ====================
 * 格子上的卡 —— 把一张卡摆进格子的矩形、画出来、能被拖；买下时扣钱清卡位。
 *
 * 怎么用：cellCards.buy(slot, cellIndex);  cellCards.layout(card, cellRect);
 * 约定：卡片等比缩放进格子（横竖同一个系数，垂直居中）；文字只记相对位置的点。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var hooks = require('../../../../support/hooks.js');
var dragItem = require('../../../../support/dragItem.js');
var drawFrame = require('../../../../support/drawFrame.js').drawFrame;
var drawText = require('../../../../support/drawText.js');
var toPixels = require('../toPixels.js');
var drawItems = require('./drawItems.js');
var rowUtil = require('./rowUtil.js');
var dragCards = require('./dragCards.js');

// 把卡按相对位置摆进一个格子的矩形
// 等比缩放：横竖用同一个系数（格子宽 ÷ 卡片宽），垂直方向居中
// card - { parts, rects, anchorW, anchorH }；cellRect - 格子的像素矩形
function layout(card, cellRect) {
  var k = cellRect.w / card.anchorW;
  var offY = cellRect.y;      // 左上角对齐：和格子同一原点

  for (var p = 0; p < card.parts.length; p++) {
    var part = card.parts[p];
    var r = card.rects[p];

    // 文字：只有相对位置（左上角那个点）
    if (part.relPoint) {
      r.x = Math.round(cellRect.x + part.relPoint.x * cellRect.w);
      r.y = Math.round(offY + part.relPoint.y * card.anchorH * k);
      continue;
    }

    var rel = part.rel;

    r.x = Math.round(cellRect.x + rel.x * card.anchorW * k);
    r.y = Math.round(offY + rel.y * card.anchorH * k);
    r.w = Math.round(rel.w * card.anchorW * k);
    r.h = Math.round(rel.h * card.anchorH * k);
  }
}

// 造一张落在格子上的卡：记相对位置 + 画出来（底座和角标那两块记下来，合成时要改它们）
// id - 拖动 id（商店卡的 slot）；cellIndex - 格子索引；cell - cells 里那一项
function putCard(id, cellIndex, cell) {
  var names = state.dragNames[id] || [];
  var anchor = null;
  var unit = { x: 0, y: 0, w: 1, h: 1 };
  var n;

  // 卡片盒子 = 有 role: icon 的那一行；没有就用第一行
  // 顺便把图标行上的 weapon / level 记到卡上（开火查武器表用）
  var iconRow = null;

  for (n = 0; n < names.length; n++) {
    if (state.rowOf[names[n]].role === 'icon') {
      anchor = state.rowOf[names[n]].rect;
      iconRow = state.rowOf[names[n]];
    }
  }
  if (!anchor) anchor = state.rowOf[names[0]].rect;

  var card = {
    id: id,
    cellIndex: cellIndex,
    parts: [],
    rects: [],
    anchorW: anchor.w,
    anchorH: anchor.h,
    weapon: iconRow ? iconRow.weapon : undefined,
    level: iconRow ? iconRow.level : undefined,
  };

  for (n = 0; n < names.length; n++) {
    var row = state.rowOf[names[n]];

    // 快照：格子上的卡不跟着商店刷新变
    var snap = {
      image: row.image, frames: row.frames, frame: row.frame, text: row.text, color: row.color,
      weapon: row.weapon, level: row.level,
    };

    // 文字只记相对位置（左上角那个点）；图记相对矩形
    if (row.text !== undefined) {
      var textPart = {
        row: snap,
        relPoint: { x: (row.point.x - anchor.x) / anchor.w, y: (row.point.y - anchor.y) / anchor.h },
        size: toPixels.fontSize(row),
      };

      card.parts.push(textPart);
      if (row.role === 'count') card.countPart = textPart;
      card.rects.push({ x: 0, y: 0 });
      continue;
    }

    var imgPart = { row: snap, rel: rowUtil.relativeRect(row.rect, anchor, unit), size: 0 };

    card.parts.push(imgPart);
    if (row.role === 'base') card.basePart = imgPart;
    card.rects.push({ x: 0, y: 0, w: 0, h: 0 });
  }

  layout(card, cell.rect);

  // 格子上的卡算战场：跟着一起缩
  card.item = queue.add({
    layer: queue.LAYER.card,
    draw: drawItems.wrapZoom({ part: 'field' }, function (ctx) {
      for (var p = 0; p < card.parts.length; p++) {
        var part = card.parts[p];

        if (part.row.text !== undefined) {
          drawText.draw(ctx, String(part.row.text), card.rects[p], { size: part.size, color: part.row.color });
        } else {
          drawFrame(ctx, rowUtil.assetOf(part.row), part.row.frame || 'default', card.rects[p]);
        }
      }
    }),
  });

  return card;
}

// 扣钱 + 清卡位（不造卡）：买下 和「买下再合成」共用
// slot - 卡位号；返回 这一位的售价
function pay(slot) {
  var names = state.bySlotNames[slot] || [];
  var price = null;
  var n;

  for (n = 0; n < names.length; n++) {
    if (state.rowOf[names[n]].role === 'price') price = state.rowOf[names[n]];
  }

  if (!price) throw new Error('[scene] slot ' + slot + ' has no row with role: price');

  var wallet = rowUtil.roleRow('wallet');
  wallet.text = String(Number(wallet.text) - Number(price.text));

  // 卡位清空：底座 / 卡牌 / 角标 / 银币 / 价格
  for (n = 0; n < names.length; n++) {
    var item = state.itemsByName[names[n]];
    if (item) queue.remove(item);
  }

  state.clearedSlots[slot] = true;

  return Number(price.text);
}

// 买下：扣钱 → 整张卡落到格子上 → 卡位清空
// slot - 卡位号；cellIndex - 格子索引
function buy(slot, cellIndex) {
  pay(slot);

  // 卡落到格子上（拖动时带着什么就落什么：底座 / 图 / 角标）
  var cell = state.cells[cellIndex];
  var card = putCard(slot, cellIndex, cell);

  state.cardSeq++;
  card.dragId = 'card' + state.cardSeq;
  state.drags[card.dragId] = dragItem.create(card.rects);
  state.kindOf[card.dragId] = 'cell';
  state.cardById[card.dragId] = card;
  state.placed[cellIndex] = card;

  dragCards.refreshSpots();
  hooks.emit('sound.play', 'place');

  // 诊断（一行要短，屏幕日志每行只显示 60 字）：格子矩形 vs 卡第一块矩形
  var cr = cell.rect;
  var k0 = card.rects[0];

  console.log('[scene] c' + (cellIndex + 1) +
    ' cell ' + Math.round(cr.x) + ',' + Math.round(cr.y) + ' ' + Math.round(cr.w) + 'x' + Math.round(cr.h) +
    ' p0 ' + Math.round(k0.x) + ',' + Math.round(k0.y) + ' ' + Math.round(k0.w) + 'x' + Math.round(k0.h));
}

module.exports = {
  layout: layout,
  putCard: putCard,
  pay: pay,
  buy: buy,
};
