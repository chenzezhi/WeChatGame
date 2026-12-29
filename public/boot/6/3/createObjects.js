'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据算出矩形，登记进渲染队列，交出场景对象。
 *
 * 怎么用：assets 就绪后 require 一次；场景登记在 runtime 的 'scene'，形状 { update(dt) }。
 * 约定：坐标一律写屏幕比例，换像素在 toPixels 里做；
 *       铺法由 tileGrid / buildCells 算，画只走出口工具（drawFrame）。
 *       行里写 layout 是棋盘，写 cell 是人物，只有 image 是平铺。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var tileGrid = require('../../../support/tileGrid.js');
var drawFrame = require('../../../support/drawFrame.js').drawFrame;
var drawText = require('../../../support/drawText.js');
var wireEvents = require('./wireEvents.js');
var buildCells = require('./buildCells.js');
var placePlayer = require('./placePlayer.js');
var moveAlongPath = require('./moveAlongPath.js');
var bindTouch = require('./bindTouch.js');
var toPixels = require('./toPixels.js');
var dragItem = require('../../../support/dragItem.js');
var pickCell = require('../../../support/pickCell.js');
var ratioToPx = require('../../../support/ratioToPx.js');
var frameAnim = require('../../../support/frameAnim.js');
var viewZoom = require('../../../support/viewZoom.js');
var soundMixer = require('../../../support/soundMixer.js');
var hooks = require('../../../support/hooks.js');
var screen = require('../../2/setCoordinateBase.js');

var data = runtime.get('data');
var assets = runtime.get('assets');

if (!data) throw new Error('[scene] no data: readData did not run');
if (!assets) throw new Error('[scene] no assets: createAssets did not run');

// 音效管理器挂上素材仓库（名字 → 素材后就能播）
soundMixer.use(assets);

// 单图的一项：帧名每帧从行上读（刷新换卡才生效）
// 行上有 animRun 就是帧动画：按当前时刻算该画哪一帧
// asset - { img, frames }；row - 数据行；rect - 像素矩形
function makeSingleDraw(asset, row, rect) {
  // 数据写了 rotate（角度，正数顺时针）就传给出口：绕矩形中心转
  var transform = row.rotate ? { rotate: row.rotate } : undefined;

  return function (ctx) {
    var name = row.animRun ? row.animRun.at(Date.now()) : (row.frame || 'default');

    drawFrame(ctx, asset, name, rect, transform);
  };
}

// 一项的 draw：一组 { rect, frame } → 逐个画
// asset - { img, frames }；list - [{ rect, frame }]
function makeDraw(asset, list) {
  return function (ctx) {
    for (var i = 0; i < list.length; i++) {
      drawFrame(ctx, asset, list[i].frame, list[i].rect);
    }
  };
}

// 一项的 draw：画一段文字
// row  - 数据行；每次画都读 row.text（扣钱、刷新这类改动才生效）
// point / style - 见 drawText
function makeTextDraw(row, point, style) {
  return function (ctx) {
    drawText.draw(ctx, String(row.text), point, style);
  };
}

// 战场的东西画的时候套一层缩放（绕屏幕中心）；别的行原样返回
// row - 数据行（part === 'field' 才算战场）；drawFn - 原来的画法
function wrapZoom(row, drawFn) {
  if (!row || row.part !== 'field') return drawFn;

  return function (ctx) {
    var k = viewZoom.get();

    if (!k || k === 1) {
      drawFn(ctx);
      return;
    }

    ctx.save();
    ctx.translate(screen.screenW / 2, screen.screenH / 2);
    ctx.scale(k, k);
    ctx.translate(-screen.screenW / 2, -screen.screenH / 2);
    drawFn(ctx);
    ctx.restore();
  };
}

// 层号：数据里写数字（越小越靠上），没写就用给的默认层
// row - 数据行；def - 默认层号
function layerOf(row, def) {
  if (row.layer === undefined) return def;

  if (typeof row.layer !== 'number') {
    throw new Error('[scene] ' + row.name + ' layer must be a number: ' + row.layer);
  }

  return row.layer;
}

// 每行都要区域四个数，缺了就说清是谁缺
function checkArea(row) {
  if (row.x === undefined || row.y === undefined || row.w === undefined || row.h === undefined) {
    throw new Error('[scene] ' + row.name + ' missing x / y / w / h');
  }
}

// 取素材：没载进来就报错，不画
function assetOf(row) {
  var asset = assets[row.image];
  if (!asset) throw new Error('[scene] ' + row.name + ': image not loaded: ' + row.image);
  return asset;
}

var rows = data.rows;
var cells = null;          // 棋盘格子：人物、以后走路和吸附都靠它
var walkers = [];          // 每帧要推进的东西
var itemsByName = {};      // 行名字 → 队列项（拖动置顶要用）
var i;

// 第一趟 棋盘：先把格子算出来，后面的东西要按它定位
for (i = 0; i < rows.length; i++) {
  var board = rows[i];
  if (!board.layout) continue;

  checkArea(board);

  cells = buildCells.build(board);
  runtime.set('cells', cells);

  var drawn = [];
  for (var c = 0; c < cells.length; c++) {
    if (cells[c].frame) drawn.push(cells[c]);   // 空位不画
  }

  queue.add({ layer: queue.LAYER.board, draw: wrapZoom(board, makeDraw(assetOf(board), drawn)) });

  console.log('[scene] ' + board.name + ' ' + cells.length + ' cells, ' + drawn.length + ' drawn');
}

// 第二趟 人物 / 文字 / 图（平铺或单图）
for (i = 0; i < rows.length; i++) {
  var row = rows[i];
  if (row.layout) continue;

  // 文字行：只写字，不画图（左上角坐标，不需要宽高）
  if (row.text !== undefined) {
    row.point = toPixels.textPoint(row);

    if (!row.color) throw new Error('[scene] ' + row.name + ' missing color');

    var style = { size: toPixels.fontSize(row), color: row.color };
    itemsByName[row.name] = queue.add({
      layer: layerOf(row, queue.LAYER.ui),
      draw: makeTextDraw(row, row.point, style),
    });

    console.log('[scene] ' + row.name + ' text');
    continue;
  }

  if (!row.image) continue;

  var asset = assetOf(row);
  var frame = row.frame || 'default';

  // 补 rect：人物由格子算，其余（背景）由数据写的区域算
  if (row.cell !== undefined) {
    row.rect = placePlayer.rectOf(row, asset.img, cells);

    queue.add({ layer: queue.LAYER.player, draw: wrapZoom(row, makeDraw(asset, [{ rect: row.rect, frame: frame }])) });

    // 写了路线才会走
    if (row.path) walkers.push(moveAlongPath.create(row, cells, row.rect));

    console.log('[scene] ' + row.name + ' cell ' + row.cell + ' ' + Math.round(row.rect.x) + ',' + Math.round(row.rect.y));
    continue;
  }

  // 单图：整张图放在区域里（没写 tile 就是这种）；w / h 写一个就够
  if (!row.tile) {
    // 算比例用哪一帧：写了 frame 用它；网格切图的用第一帧（不然会拿整张长条图去算）
    var sizeFrame = frame;
    if (!row.frame && row.grid) sizeFrame = Object.keys(asset.frames)[0];

    // 吸到设备像素后写回 row.rect：画的和拖动改的是同一个对象
    row.rect = toPixels.snap(toPixels.singleRect(row, asset, sizeFrame));

    // 帧序列：写了 anim 就按它播；只写了 grid + fps 就按切出来的帧顺序播
    if (row.anim) {
      row.animRun = frameAnim.create({ frame: row.anim.frame, count: row.anim.count, fps: row.fps });
    } else if (row.grid && row.fps) {
      row.animRun = frameAnim.create({ names: Object.keys(asset.frames), fps: row.fps });
    }

    itemsByName[row.name] = queue.add({
      layer: layerOf(row, queue.LAYER.ui),
      draw: wrapZoom(row, makeSingleDraw(asset, row, row.rect)),
    });
    console.log('[scene] ' + row.name + ' single');
    continue;
  }

  checkArea(row);
  row.rect = toPixels.areaOf(row);

  // 平铺：图片尺寸 → 铺满区域
  var size = toPixels.imageSize(row, asset, frame);
  var tiles = tileGrid.fill(row.rect, size.w, size.h);
  var list = [];

  for (var t = 0; t < tiles.length; t++) {
    list.push({ rect: toPixels.snap(tiles[t]), frame: frame });
  }

  queue.add({ layer: layerOf(row, queue.LAYER.bg), draw: makeDraw(asset, list) });
  console.log('[scene] ' + row.name + ' ' + list.length + ' rects');
}

/* ==================== 拖动 ====================
 * 写了 drag 的行可以拖；同一个 slot 的行一起动（卡牌 + 它的底座）。
 * 命中区按比例矩形登记，坐标是像素的换算回来。
 * ==============================================*/

var rowOf = {};         // 行名字 → 行
var bySlotNames = {};   // slot → [名字]（同 slot 的行：置顶和买下清空都按它）
var dragGroups = {};    // slot → [rect]
var dragNames = {};     // slot → [名字]（拖动带走的那些行：底座 / 图 / 角标）
var dragOf = {};        // 命中区名字 → 拖动 id
var kindOf = {};        // 拖动 id → 'shop'（商店里的卡）/ 'cell'（格子上的卡）
var spots = [];         // 商店卡的命中区（比例）

// 像素矩形 → 比例矩形（命中区要用比例）
function ratioRect(rect) {
  return {
    x: rect.x / screen.screenW,
    y: rect.y / screen.screenH,
    w: rect.w / screen.screenW,
    h: rect.h / screen.screenH,
  };
}

for (i = 0; i < rows.length; i++) {
  var srow = rows[i];

  if (srow.name) rowOf[srow.name] = srow;
  if (srow.slot === undefined) continue;

  if (!bySlotNames[srow.slot]) bySlotNames[srow.slot] = [];
  bySlotNames[srow.slot].push(srow.name);
}

for (i = 0; i < rows.length; i++) {
  var drow = rows[i];

  // 能拖的、能点的，而且要有矩形（文字不登记命中区：它压在卡上，按卡算）
  if (!drow.rect || !(drow.drag || drow.tap)) continue;

  spots.push({ name: drow.name, rect: ratioRect(drow.rect) });

  if (!drow.drag) continue;

  var slot = drow.slot !== undefined ? drow.slot : drow.name;

  if (!dragGroups[slot]) {
    dragGroups[slot] = [];
    dragNames[slot] = [];
  }

  dragGroups[slot].push(drow.rect);
  dragNames[slot].push(drow.name);
  dragOf[drow.name] = slot;
  kindOf[slot] = 'shop';
}

// 文字行也能被拖（角标跟着卡走）：它没有矩形，用左上角那个点
for (i = 0; i < rows.length; i++) {
  var trow = rows[i];

  if (!trow.drag || trow.rect || !trow.point) continue;

  var tslot = trow.slot !== undefined ? trow.slot : trow.name;

  if (!dragGroups[tslot]) {
    dragGroups[tslot] = [];
    dragNames[tslot] = [];
  }

  dragGroups[tslot].push(trow.point);
  dragNames[tslot].push(trow.name);
}

// 按 role 找一行（role 是数据里写的标记，代码里不出现具体名字）
// role - 角色名，比如 'wallet'
function roleRow(role) {
  for (var n = 0; n < rows.length; n++) {
    if (rows[n].role === role) return rows[n];
  }

  throw new Error('[scene] no row with role: ' + role);
}

// 一块矩形按它在卡片里的相对位置，换算进目标矩形（卡片 → 格子）
// rect - 要换算的矩形；from - 卡片矩形；to - 格子的矩形
function relativeRect(rect, from, to) {
  return {
    x: to.x + (rect.x - from.x) / from.w * to.w,
    y: to.y + (rect.y - from.y) / from.h * to.h,
    w: rect.w / from.w * to.w,
    h: rect.h / from.h * to.h,
  };
}

/* ==================== 格子上的卡 ==================== */

var placed = {};       // 格子索引 → 卡
var cardById = {};     // 拖动 id → 卡
var cardSeq = 0;       // 给格子上的卡起拖动 id
var clearedSlots = {}; // 被买空的卡位（刷新时要把它们补回来）

// 把卡按相对位置摆进一个格子的矩形
// 等比缩放：横竖用同一个系数（格子宽 ÷ 卡片宽），垂直方向居中；
// 分轴缩会把不同比例的图标拉长（格子宽高不相等时更明显）
// card - { parts, rects, anchorW, anchorH }；cellRect - 格子的像素矩形
function layout(card, cellRect) {
  var k = cellRect.w / card.anchorW;                       // 等比系数
  var offY = cellRect.y + (cellRect.h - card.anchorH * k) / 2;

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

// 造一张落在格子上的卡：记相对位置 + 画出来（可拖）
// id - 拖动 id（商店卡的 slot）；cellIndex - 格子索引；cell - cells 里那一项
function putCard(id, cellIndex, cell) {
  var names = dragNames[id] || [];
  var anchor = null;
  var unit = { x: 0, y: 0, w: 1, h: 1 };
  var n;

  // 卡片盒子 = 有 role: icon 的那一行
  for (n = 0; n < names.length; n++) {
    if (rowOf[names[n]].role === 'icon') anchor = rowOf[names[n]].rect;
  }
  if (!anchor) anchor = rowOf[names[0]].rect;

  var card = { id: id, cellIndex: cellIndex, parts: [], rects: [], anchorW: anchor.w, anchorH: anchor.h };

  for (n = 0; n < names.length; n++) {
    var row = rowOf[names[n]];

    // 快照：格子上的卡不跟着商店刷新变
    var snap = { image: row.image, frames: row.frames, frame: row.frame, text: row.text, color: row.color };

    // 文字只记相对位置（左上角那个点）；图记相对矩形
    if (row.text !== undefined) {
      card.parts.push({
        row: snap,
        relPoint: { x: (row.point.x - anchor.x) / anchor.w, y: (row.point.y - anchor.y) / anchor.h },
        size: toPixels.fontSize(row),
      });
      card.rects.push({ x: 0, y: 0 });
      continue;
    }

    card.parts.push({ row: snap, rel: relativeRect(row.rect, anchor, unit), size: 0 });
    card.rects.push({ x: 0, y: 0, w: 0, h: 0 });
  }

  layout(card, cell.rect);

  // 画在 card 层：买下来的卡拖动时要压在商店面板上面
  // 格子上的卡也算战场：跟着一起缩
  card.item = queue.add({
    layer: queue.LAYER.card,
    draw: wrapZoom({ part: 'field' }, function (ctx) {
      for (var p = 0; p < card.parts.length; p++) {
        var part = card.parts[p];

        if (part.row.text !== undefined) {
          drawText.draw(ctx, String(part.row.text), card.rects[p], { size: part.size, color: part.row.color });
        } else {
          drawFrame(ctx, assetOf(part.row), part.row.frame || 'default', card.rects[p]);
        }
      }
    }),
  });

  return card;
}

// 命中区 = 商店卡 + 格子上的卡（格子上的后登记，在上面）
function refreshSpots() {
  var list = spots.slice();
  var k;

  for (k in placed) {
    dragOf['cell:' + k] = placed[k].dragId;
    list.push({ name: 'cell:' + k, rect: ratioRect(cells[k].rect) });
  }

  bindTouch.refresh(list);
}

// 买下：扣钱 → 整张卡落到格子上 → 卡位清空
// slot - 卡位号；cellIndex - 格子索引
function buy(slot, cellIndex) {
  var names = bySlotNames[slot] || [];
  var price = null;
  var n;

  for (n = 0; n < names.length; n++) {
    if (rowOf[names[n]].role === 'price') price = rowOf[names[n]];
  }

  if (!price) throw new Error('[scene] slot ' + slot + ' has no row with role: price');

  var wallet = roleRow('wallet');
  wallet.text = String(Number(wallet.text) - Number(price.text));

  // 卡落到格子上（拖动时带着什么就落什么：底座 / 图 / 角标）
  var card = putCard(slot, cellIndex, cells[cellIndex]);

  cardSeq++;
  card.dragId = 'card' + cardSeq;
  drags[card.dragId] = dragItem.create(card.rects);
  kindOf[card.dragId] = 'cell';
  cardById[card.dragId] = card;
  placed[cellIndex] = card;

  // 卡位清空：底座 / 卡牌 / 角标 / 银币 / 价格
  for (n = 0; n < names.length; n++) {
    var item = itemsByName[names[n]];
    if (item) queue.remove(item);
  }

  clearedSlots[slot] = true;

  refreshSpots();
  hooks.emit('sound.play', 'place');

  // 诊断：格子矩形 vs 卡第一块矩形（对齐对不对一眼看出）
  var cr = cells[cellIndex].rect;
  var k0 = card.rects[0];

  console.log('[scene] slot ' + slot + ' -> cell ' + cellIndex +
    ' | cell ' + Math.round(cr.x) + ',' + Math.round(cr.y) + ' ' + Math.round(cr.w) + 'x' + Math.round(cr.h) +
    ' | part0 ' + Math.round(k0.x) + ',' + Math.round(k0.y) + ' ' + Math.round(k0.w) + 'x' + Math.round(k0.h) +
    ' | anchor ' + Math.round(card.anchorW) + 'x' + Math.round(card.anchorH) +
    ' | wallet ' + wallet.text);
}

var drags = {};        // slot → dragItem
var dragging = null;   // 正在拖的 slot

for (var slotKey in dragGroups) drags[slotKey] = dragItem.create(dragGroups[slotKey]);

// 拖动的三个动作：接线表里 do 写 grab / follow / drop
var actions = {
  grab: function () {
    return function (arg) {
      var s = dragOf[arg.name];
      if (!s) return;

      dragging = s;
      drags[s].start(ratioToPx.px(arg.x, 'x'), ratioToPx.px(arg.y, 'y'));

      // 层级一开始就定好了（数字越小越靠上），拖动时不调顺序
    };
  },

  follow: function () {
    return function (arg) {
      if (!dragging) return;
      drags[dragging].move(ratioToPx.px(arg.x, 'x'), ratioToPx.px(arg.y, 'y'));
    };
  },

  // 松手：落点决定结果（商店卡买下 / 格子上的卡移动或互换 / 外面回原位）
  place: function () {
    return function (arg) {
      if (!dragging) return;

      var s = dragging;
      dragging = null;

      // 先复位：后面按原样算相对位置和落点
      drags[s].end();

      var point = { x: ratioToPx.px(arg.x, 'x'), y: ratioToPx.px(arg.y, 'y') };
      var cell = pickCell.at(point, cells);
      if (!cell) return;

      var idx = cells.indexOf(cell);
      if (idx < 0) return;

      // 来源是商店卡：格子空着才能买
      if (kindOf[s] === 'shop') {
        if (placed[idx]) return;
        buy(s, idx);
        return;
      }

      // 来源是格子上的卡：空格移过去 / 有卡互换 / 放回原格
      var card = cardById[s];
      var src = card.cellIndex;
      var other = placed[idx] || null;

      if (idx === src) {
        layout(card, cell.rect);
        return;
      }

      if (other) {
        placed[idx] = card;
        placed[src] = other;
        card.cellIndex = idx;
        other.cellIndex = src;
        layout(card, cells[idx].rect);
        layout(other, cells[src].rect);
      } else {
        delete placed[src];
        placed[idx] = card;
        card.cellIndex = idx;
        layout(card, cell.rect);
      }

      refreshSpots();
      hooks.emit('sound.play', 'place');
    };
  },

  // 开始战斗：缩战场（倍数取 role: battle 那行的 zoom）→ 藏起商店（part: 'shop' 的行）
  battleStart: function () {
    return function () {
      var battle = roleRow('battle');

      viewZoom.set(battle.zoom);

      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        if (row.part !== 'shop' || !row.name) continue;

        var item = itemsByName[row.name];
        if (item) queue.remove(item);
      }

      console.log('[scene] battle start, zoom ' + viewZoom.get());
    };
  },

  // 点击：按命中项找到那一行，行里写了 tap 就把那个事件发出去
  tap: function () {
    return function (arg) {
      var row = rowOf[arg && arg.name];
      if (!row || !row.tap) return;

      hooks.emit(row.tap, arg.name);
    };
  },

  // 刷新：扣银币 → 刷新价 +1 → 三张卡换新（可重复）
  refresh: function () {
    return function () {
      var wallet = roleRow('wallet');
      var price = roleRow('refreshPrice');
      var pool = [];
      var cards = [];
      var n;

      for (n = 0; n < rows.length; n++) {
        if (rows[n].pool && rows[n].frame) pool.push(rows[n].frame);
        if (rows[n].role === 'icon') cards.push(rows[n]);
      }

      if (!pool.length) throw new Error('[scene] pool is empty');

      wallet.text = String(Number(wallet.text) - Number(price.text));
      price.text = String(Number(price.text) + 1);

      for (n = 0; n < cards.length; n++) {
        cards[n].frame = pool[Math.floor(Math.random() * pool.length)];
      }

      // 被买空的卡位：把整组（底座 / 卡 / 角标 / 银币 / 价格）放回队列
      for (var s in clearedSlots) {
        if (!clearedSlots[s]) continue;

        var names = bySlotNames[s] || [];
        for (n = 0; n < names.length; n++) {
          var item = itemsByName[names[n]];
          if (item) queue.add(item);
        }

        clearedSlots[s] = false;
      }

      hooks.emit('sound.play', 'place');

      console.log('[scene] refresh -> wallet ' + wallet.text + ', price ' + price.text);
    };
  },

  // 松手直接回原位（不买）
  drop: function () {
    return function () {
      if (!dragging) return;

      drags[dragging].end();
      dragging = null;
    };
  },
};

bindTouch.bind(spots);

// 接线：事件 → 动作（接线表的行写成 { on, do, ... }）
var rules = [];
for (i = 0; i < rows.length; i++) {
  if (rows[i].on) rules.push(rows[i]);
}
wireEvents.wire(rules, { assets: assets, actions: actions });

// 屏幕日志的绘制（队列 log 层）
require('./addLog.js');

// 场景对象：对外只给 update，第 7 步每帧调它
runtime.set('scene', {
  update: function (dt) {
    for (var u = 0; u < walkers.length; u++) walkers[u].update(dt);
  },
});
