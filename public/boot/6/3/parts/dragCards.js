'use strict';

/* ==================== 功能 ====================
 * 拖动 —— 把可拖/可点的行归组，登记命中区（比例），并把拖动器和格子上的卡接起来。
 *
 * 怎么用：dragCards.build();  dragCards.refreshSpots();
 *       拖动时 dragCards.raise(id) 置顶 / 松手 dragCards.lower(id) 放回原层；
 * 约定：命中区 = 商店卡（固定的）+ 格子上的卡（每次挪动后重建）；
 *       拖动 id：商店卡用它的 slot，格子上的卡用 'cardN'。
 * ==============================================*/

var state = require('./state.js');
var screen = require('../../../2/setCoordinateBase.js');
var dragItem = require('../../../../support/dragItem.js');
var queue = require('../../../../support/renderQueue.js');
var bindTouch = require('../bindTouch.js');
var rowUtil = require('./rowUtil.js');

// 归组 + 建拖动器 + 商店卡命中区
function build() {
  var rows = state.rows;
  var i;

  for (i = 0; i < rows.length; i++) {
    var srow = rows[i];

    if (srow.name) state.rowOf[srow.name] = srow;
    if (srow.slot === undefined) continue;

    if (!state.bySlotNames[srow.slot]) state.bySlotNames[srow.slot] = [];
    state.bySlotNames[srow.slot].push(srow.name);
  }

  // 有矩形的行：能拖或能点就登记命中区（文字不登记：它压在卡上，按卡算）
  for (i = 0; i < rows.length; i++) {
    var drow = rows[i];

    if (!drow.rect || !(drow.drag || drow.tap)) continue;

    state.spots.push({ name: drow.name, rect: rowUtil.ratioRect(drow.rect) });

    if (!drow.drag) continue;

    var slot = drow.slot !== undefined ? drow.slot : drow.name;

    if (!state.dragGroups[slot]) {
      state.dragGroups[slot] = [];
      state.dragNames[slot] = [];
    }

    state.dragGroups[slot].push(drow.rect);
    state.dragNames[slot].push(drow.name);
    state.dragOf[drow.name] = slot;
    state.kindOf[slot] = 'shop';
  }

  // 文字行也能被拖（角标跟着卡走）：用它的左上角那个点
  for (i = 0; i < rows.length; i++) {
    var trow = rows[i];

    if (!trow.drag || trow.rect || !trow.point) continue;

    var tslot = trow.slot !== undefined ? trow.slot : trow.name;

    if (!state.dragGroups[tslot]) {
      state.dragGroups[tslot] = [];
      state.dragNames[tslot] = [];
    }

    state.dragGroups[tslot].push(trow.point);
    state.dragNames[tslot].push(trow.name);
  }

  for (var key in state.dragGroups) state.drags[key] = dragItem.create(state.dragGroups[key]);
}

// 这次拖动带着的那些队列项（商店卡 = 这个 slot 的所有行；格子卡 = 那一项）
function itemsOf(id) {
  var out = [];
  var n;

  if (state.kindOf[id] !== 'shop') {
    var card = state.cardById[id];
    if (card && card.item) out.push(card.item);
    return out;
  }

  var names = state.bySlotNames[id] || [];

  for (n = 0; n < names.length; n++) {
    var item = state.itemsByName[names[n]];
    if (item) out.push(item);
  }

  return out;
}

// 拖动置顶：层号抬到人物那一层（同层后加的盖在上面）→ 压住人物和格子上的卡
function raise(id) {
  var items = itemsOf(id);

  for (var n = 0; n < items.length; n++) {
    var item = items[n];

    item.dragLayer = item.layer;
    item.layer = queue.LAYER.player;
    queue.remove(item);
    queue.add(item);
  }
}

// 松手：层号放回原来的，位置也回到本层原来的顺序
function lower(id) {
  var items = itemsOf(id);

  for (var n = 0; n < items.length; n++) {
    var item = items[n];
    if (item.dragLayer === undefined) continue;

    item.layer = item.dragLayer;
    delete item.dragLayer;
    queue.remove(item);
    queue.add(item);
  }
}

// 命中区重建：商店卡 + 格子上的卡（格子上的后登记，在上面）
function refreshSpots() {
  var list = state.spots.slice();
  var k;

  for (k in state.placed) {
    state.dragOf['cell:' + k] = state.placed[k].dragId;
    list.push({ name: 'cell:' + k, rect: rowUtil.ratioRect(state.cells[k].rect) });
  }

  bindTouch.refresh(list);
}

module.exports = {
  build: build,
  refreshSpots: refreshSpots,
  raise: raise,
  lower: lower,
};
