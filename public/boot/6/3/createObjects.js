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
var screen = require('../../2/setCoordinateBase.js');

var data = runtime.get('data');
var assets = runtime.get('assets');

if (!data) throw new Error('[scene] no data: readData did not run');
if (!assets) throw new Error('[scene] no assets: createAssets did not run');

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
// rect / style - 见 drawText
function makeTextDraw(row, rect, style) {
  return function (ctx) {
    drawText.draw(ctx, String(row.text), rect, style);
  };
}

// 层号：数据里写 layer（名字，取 queue.LAYER 的键），没写就用给的默认层
// row - 数据行；def - 默认层号
function layerOf(row, def) {
  if (!row.layer) return def;

  var n = queue.LAYER[row.layer];
  if (n === undefined) throw new Error('[scene] ' + row.name + ' unknown layer: ' + row.layer);

  return n;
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

  queue.add({ layer: queue.LAYER.board, draw: makeDraw(assetOf(board), drawn) });

  console.log('[scene] ' + board.name + ' ' + cells.length + ' cells, ' + drawn.length + ' drawn');
}

// 第二趟 人物 / 文字 / 图（平铺或单图）
for (i = 0; i < rows.length; i++) {
  var row = rows[i];
  if (row.layout) continue;

  // 文字行：只写字，不画图
  if (row.text !== undefined) {
    checkArea(row);
    row.rect = toPixels.areaOf(row);

    if (!row.color) throw new Error('[scene] ' + row.name + ' missing color');

    var style = { size: toPixels.fontSize(row), color: row.color };
    itemsByName[row.name] = queue.add({
      layer: layerOf(row, queue.LAYER.ui),
      draw: makeTextDraw(row, row.rect, style),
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

    queue.add({ layer: queue.LAYER.player, draw: makeDraw(asset, [{ rect: row.rect, frame: frame }]) });

    // 写了路线才会走
    if (row.path) walkers.push(moveAlongPath.create(row, cells, row.rect));

    console.log('[scene] ' + row.name + ' cell ' + row.cell + ' ' + Math.round(row.rect.x) + ',' + Math.round(row.rect.y));
    continue;
  }

  // 单图：整张图放在区域里（没写 tile 就是这种）；w / h 写一个就够
  if (!row.tile) {
    // 吸到设备像素后写回 row.rect：画的和拖动改的是同一个对象
    row.rect = toPixels.snap(toPixels.singleRect(row, asset, frame));

    itemsByName[row.name] = queue.add({
      layer: layerOf(row, queue.LAYER.ui),
      draw: makeDraw(asset, [{ rect: row.rect, frame: frame }]),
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
var dragOf = {};        // 行名字 → slot
var spots = [];         // 命中区（比例）

for (i = 0; i < rows.length; i++) {
  var srow = rows[i];

  if (srow.name) rowOf[srow.name] = srow;
  if (srow.slot === undefined) continue;

  if (!bySlotNames[srow.slot]) bySlotNames[srow.slot] = [];
  bySlotNames[srow.slot].push(srow.name);
}

for (i = 0; i < rows.length; i++) {
  var drow = rows[i];
  if (!drow.drag || !drow.rect) continue;

  var slot = drow.slot !== undefined ? drow.slot : drow.name;

  if (!dragGroups[slot]) {
    dragGroups[slot] = [];
    dragNames[slot] = [];
  }

  dragGroups[slot].push(drow.rect);
  dragNames[slot].push(drow.name);
  dragOf[drow.name] = slot;

  spots.push({
    name: drow.name,
    rect: {
      x: drow.rect.x / screen.screenW,
      y: drow.rect.y / screen.screenH,
      w: drow.rect.w / screen.screenW,
      h: drow.rect.h / screen.screenH,
    },
  });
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

// 买下：扣钱 → 整张卡（底座 / 图 / 角标）落到格子上 → 卡位清空
// slot - 卡位号；cell - 落到的格子（cells 里那一项）
function buy(slot, cell) {
  var names = bySlotNames[slot] || [];
  var price = null;
  var icon = null;
  var n;

  for (n = 0; n < names.length; n++) {
    var r = rowOf[names[n]];

    if (r.role === 'price') price = r;
    if (r.role === 'icon') icon = r;
  }

  if (!price) throw new Error('[scene] slot ' + slot + ' has no row with role: price');

  var wallet = roleRow('wallet');
  wallet.text = String(Number(wallet.text) - Number(price.text));

  // 格子上落下整张卡：拖动时带着什么，这里就落什么（底座 / 图 / 角标）
  if (icon) {
    var names2 = dragNames[slot] || [];
    var pieces = [];
    var q;

    for (q = 0; q < names2.length; q++) {
      var part = rowOf[names2[q]];
      var rect = toPixels.snap(relativeRect(part.rect, icon.rect, cell.rect));

      pieces.push({
        row: part,
        rect: rect,
        size: part.text !== undefined ? toPixels.fontSize(part) : 0,
      });
    }

    queue.add({
      layer: queue.LAYER.board,
      draw: function (ctx) {
        for (var p = 0; p < pieces.length; p++) {
          var one = pieces[p];

          if (one.row.text !== undefined) {
            drawText.draw(ctx, String(one.row.text), one.rect, { size: one.size, color: one.row.color });
          } else {
            drawFrame(ctx, assetOf(one.row), one.row.frame || 'default', one.rect);
          }
        }
      },
    });
  }

  // 卡位清空：底座 / 卡牌 / 角标 / 银币 / 价格
  for (n = 0; n < names.length; n++) {
    var item = itemsByName[names[n]];
    if (item) queue.remove(item);
  }

  console.log('[scene] bought slot ' + slot + ', wallet ' + wallet.text);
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

      // 置顶：同组的项挪到本层末尾（后加入的盖在上面）
      var names = bySlotNames[s];
      for (var n = 0; n < names.length; n++) {
        var item = itemsByName[names[n]];
        if (!item) continue;

        queue.remove(item);
        queue.add(item);
      }
    };
  },

  follow: function () {
    return function (arg) {
      if (!dragging) return;
      drags[dragging].move(ratioToPx.px(arg.x, 'x'), ratioToPx.px(arg.y, 'y'));
    };
  },

  // 松手：落在格子上就买下，否则回原位
  place: function () {
    return function (arg) {
      if (!dragging) return;

      var s = dragging;
      dragging = null;

      // 先复位（buy 要按原来的位置算相对关系），再决定买不买
      drags[s].end();

      var point = { x: ratioToPx.px(arg.x, 'x'), y: ratioToPx.px(arg.y, 'y') };
      var cell = pickCell.at(point, cells);

      if (cell) buy(s, cell);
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
