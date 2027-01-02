'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 编排：按数据建出对象、登记队列、接好触摸和事件，交出场景。
 *
 * 怎么用：assets 就绪后由 6/scene.js require 一次出现副作用；场景在 runtime 'scene'。
 * 约定：这里只出现"顺序"，实现都在 parts/ 下面：
 *         parts/state.js      共享状态（各子件读写同一份）
 *         parts/rowUtil.js    行工具（素材 / 层号 / 角色 / 矩形换算）
 *         parts/drawItems.js  画法（各种一项怎么画 + 战场缩放）
 *         parts/dragCards.js  拖动（命中区、拖动分组）
 *         parts/cellCards.js  格子上的卡（布局 / 造卡 / 买下）
 *         parts/cardStats.js  卡牌数值（weapon + level → 图标 / 角标 / 下一级）
 *         parts/mergeCards.js 合成（同名同级并成一张升一级）
 *         parts/sellCard.js   卖掉（拖到垃圾桶返还原价 × 比例）
 *         parts/dragInfo.js   拖动提示（屏幕正上方那行武器属性）
 *         parts/monsters.js   怪物（波次 / 出生 / 朝篝火走）
 *         parts/shoot.js      开火（连发 / 子弹 / 命中）
 *         parts/shopPanel.js  商店面板（换卡 / 藏起来 / 放回来）
 *       events/               事件：一条事件一个文件（rules 接线 + actions 实现），events/index.js 编排
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var tileGrid = require('../../../support/tileGrid.js');
var frameAnim = require('../../../support/frameAnim.js');
var soundMixer = require('../../../support/soundMixer.js');

var state = require('./parts/state.js');
var rowUtil = require('./parts/rowUtil.js');
var drawItems = require('./parts/drawItems.js');
var dragCards = require('./parts/dragCards.js');
var cardStats = require('./parts/cardStats.js');
var events = require('./events/index.js');

var wireEvents = require('./wireEvents.js');
var buildCells = require('./buildCells.js');
var placePlayer = require('./placePlayer.js');
var moveAlongPath = require('./moveAlongPath.js');
var bindTouch = require('./bindTouch.js');
var toPixels = require('./toPixels.js');

var data = runtime.get('data');
var assets = runtime.get('assets');

if (!data) throw new Error('[scene] no data: readData did not run');
if (!assets) throw new Error('[scene] no assets: createAssets did not run');

soundMixer.use(assets);

state.assets = assets;
state.rows = data.rows;

var rows = state.rows;
var i;

// 卡位上的图标和角标：按 weapon + level 去武器表补（数据里不重复写）
cardStats.fillAll();

// 篝火耐久开局值 + 屏上那个数字（第一步：扣血；第二步：爱心数字）
state.campfireHp = rowUtil.roleRow('campfireRule').hp;
rowUtil.roleRow('life').text = String(state.campfireHp);

// 第一趟 棋盘：先把格子算出来，后面的东西要按它定位
for (i = 0; i < rows.length; i++) {
  var board = rows[i];
  if (!board.layout) continue;

  rowUtil.checkArea(board);

  var cells = buildCells.build(board);
  state.cells = cells;
  runtime.set('cells', cells);

  var drawn = [];
  for (var c = 0; c < cells.length; c++) {
    if (cells[c].frame) drawn.push(cells[c]);   // 空位不画
  }

  queue.add({
    layer: queue.LAYER.board,
    draw: drawItems.wrapZoom(board, drawItems.makeDraw(rowUtil.assetOf(board), drawn)),
  });

  console.log('[scene] ' + board.name + ' ' + cells.length + ' cells, ' + drawn.length + ' drawn');
}

// 第二趟 文字 / 人物 / 单图 / 平铺
for (i = 0; i < rows.length; i++) {
  var row = rows[i];
  if (row.layout || row.monster || row.bullet) continue;

  // 文字行：只写字，不画图（左上角坐标，不需要宽高）
  if (row.text !== undefined) {
    row.point = toPixels.textPoint(row);

    if (!row.color) throw new Error('[scene] ' + row.name + ' missing color');

    var style = { size: toPixels.fontSize(row), color: row.color };
    state.itemsByName[row.name] = queue.add({
      layer: rowUtil.layerOf(row, queue.LAYER.ui),
      draw: drawItems.makeTextDraw(row, row.point, style),
    });

    console.log('[scene] ' + row.name + ' text');
    continue;
  }

  if (!row.image) continue;

  var asset = rowUtil.assetOf(row);
  var frame = row.frame || 'default';

  // 人物：站在某一格上（位置由格子算出来）
  if (row.cell !== undefined) {
    row.rect = placePlayer.rectOf(row, asset.img, state.cells);

    queue.add({
      layer: queue.LAYER.player,
      draw: drawItems.wrapZoom(row, drawItems.makeDraw(asset, [{ rect: row.rect, frame: frame }])),
    });

    if (row.path) state.walkers.push(moveAlongPath.create(row, state.cells, row.rect));

    console.log('[scene] ' + row.name + ' cell ' + row.cell);
    continue;
  }

  // 单图：整张图放在区域里；w / h 写一个就够
  if (!row.tile) {
    // 算比例用哪一帧：写了 frame 用它；网格切图的用第一帧
    var sizeFrame = frame;
    if (!row.frame && row.grid) sizeFrame = Object.keys(asset.frames)[0];

    row.rect = toPixels.snap(toPixels.singleRect(row, asset, sizeFrame));

    // 帧序列：写了 anim 就按它播；只写了 grid + fps 就按切出来的帧顺序播
    if (row.anim) {
      row.animRun = frameAnim.create({ frame: row.anim.frame, count: row.anim.count, fps: row.fps });
    } else if (row.grid && row.fps) {
      row.animRun = frameAnim.create({ names: Object.keys(asset.frames), fps: row.fps });
    }

    state.itemsByName[row.name] = queue.add({
      layer: rowUtil.layerOf(row, queue.LAYER.ui),
      draw: drawItems.wrapZoom(row, drawItems.makeSingleDraw(asset, row, row.rect)),
    });

    console.log('[scene] ' + row.name + ' single');
    continue;
  }

  // 平铺：图片尺寸 → 铺满区域
  rowUtil.checkArea(row);
  row.rect = toPixels.areaOf(row);

  var size = toPixels.imageSize(row, asset, frame);
  var tiles = tileGrid.fill(row.rect, size.w, size.h);
  var list = [];

  for (var t = 0; t < tiles.length; t++) {
    list.push({ rect: toPixels.snap(tiles[t]), frame: frame });
  }

  queue.add({
    layer: rowUtil.layerOf(row, queue.LAYER.bg),
    draw: drawItems.makeDraw(asset, list),
  });

  console.log('[scene] ' + row.name + ' ' + list.length + ' rects');
}

// 拖动：归组 + 建拖动器 + 商店卡命中区
dragCards.build();

bindTouch.bind(state.spots);

// 接线：事件 → 动作（事件都在 events/ 下，一条事件一个文件）
wireEvents.wire(events.rules, { assets: assets, actions: events.actions });

// 触发：什么时候发事件（触发表 triggers/table.js + 每帧核对）
var triggers = require('./triggers/index.js');
state.walkers.push({ update: triggers.runFrame });

// 屏幕日志的绘制（队列 log 层）
require('./addLog.js');

// 场景对象：对外只给 update，第 7 步每帧调它
runtime.set('scene', {
  update: function (dt) {
    for (var u = 0; u < state.walkers.length; u++) state.walkers[u].update(dt);
  },
});
