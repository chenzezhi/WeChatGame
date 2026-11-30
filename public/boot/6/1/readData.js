'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把棋盘和素材读成结构，登记到 data。
 *
 * 数据都是"文本 + 固定格式"，只是容器在 config/*.js 里。
 * 换容器（.js / .txt / .tsv）只影响怎么拿到那段文本，下面一行都不用动。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');
var textToRows = require('../../../support/textToRows.js');
var splitAtlas = require('../../../support/splitAtlas.js');

/* ==================== 约定 ====================
 * 第一层  文本（表格字符串 / 图集数组）—— 容器换来换去只动这一层
 * 第二层  二维数组 / 帧表               —— textToRows / splitAtlas
 * 第三层  业务结构                       —— 按表头列名取值
 * 只管把数据读成结构，不认识字符是什么意思、不认识图片
 * 产出登记在 runtime 的 'data' 下：
 *     {
 *       grid:   { w, h, rows },                  棋盘布局
 *       area:   { x, y, w, gap },                棋盘区域（x/y 是中心点）
 *       assets: [ { name, type, path }, … ]      素材清单
 *       frames: { 帧名: {x,y,w,h} }              图集帧表
 *     }
 * 任何一个数据读不到就降级成空，不让启动崩
 * ==============================================*/

// 拿模块：容器是 .js，读不到就给默认值
function readModule(path, label, fallback) {
  try {
    return require(path);
  } catch (e) {
    console.error('[data] ' + label + '读不到：' + ((e && e.message) || e));
    return fallback;
  }
}

// 按表头取列号，找不到就返回 -1
// header - 表头数组
// name   - 列名
function col(header, name) {
  return header ? header.indexOf(name) : -1;
}

// 棋盘表格文本 → { grid, area }
// text - 表格字符串，第 0 行表头，第 1 行是第一块棋盘
// 返回 { grid: {w,h,rows}, area: {x,y,w,gap} }；读不出来就给空
function parseBoard(text) {
  var empty = { grid: textToGrid.parse(''), area: { x: 0.5, y: 0.5, w: 0.8, gap: 0 } };
  if (!text) return empty;

  var rows = textToRows.parse(text);
  var header = rows[0] || [];

  var iName = col(header, '名字');
  var iX = col(header, 'x');
  var iY = col(header, 'y');
  var iW = col(header, 'w');
  var iGap = col(header, 'gap');
  var iLayout = col(header, '布局');

  // 关键列缺一个就没法用
  if (iLayout < 0) {
    console.error('[data] 棋盘表缺列：布局');
    return empty;
  }

  var r = rows[1];
  if (!r) {
    console.error('[data] 棋盘表没有数据行');
    return empty;
  }

  // 布局：一行一个字符串，用 / 分行
  var layout = String(r[iLayout] || '').split('/').join('\n');

  return {
    grid: textToGrid.parse(layout),
    area: {
      x: iX >= 0 ? Number(r[iX]) : 0.5,
      y: iY >= 0 ? Number(r[iY]) : 0.5,
      w: iW >= 0 ? Number(r[iW]) : 0.8,
      gap: iGap >= 0 ? Number(r[iGap]) : 0,
      name: iName >= 0 ? r[iName] : '',
    },
  };
}

// 素材清单文本 → 对象数组
// text - 表格字符串，第 0 行是表头
// 返回 [{ name, type, path }, …]；列名对不上时返回空数组
function parseAssets(text) {
  if (!text) return [];

  var rows = textToRows.parse(text);
  var header = rows[0] || [];
  var iName = col(header, '名字');
  var iType = col(header, '类型');
  var iPath = col(header, '路径');

  if (iName < 0 || iType < 0 || iPath < 0) {
    console.error('[data] 素材清单缺列，需要：名字 / 类型 / 路径');
    return [];
  }

  var list = [];

  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r || !r[iName]) continue;

    list.push({
      name: r[iName],
      type: r[iType],
      path: r[iPath],
    });
  }

  return list;
}

var BOARD_TEXT = readModule('../../../../config/boards.js', '棋盘', '');
var ASSETS_TEXT = readModule('../../../../config/assets.js', '素材清单', '');
var ATLAS_DATA = readModule('../../../../config/atlas/gameMap.js', '图集', null);

var BOARD = parseBoard(BOARD_TEXT);
var ASSET_LIST = parseAssets(ASSETS_TEXT);
var FRAMES = ATLAS_DATA ? splitAtlas.parse(ATLAS_DATA) : {};

runtime.set('data', {
  grid: BOARD.grid,
  area: BOARD.area,
  assets: ASSET_LIST,
  frames: FRAMES,
});

// 打点：一眼看出数据读成什么样
console.log('[data] 棋盘 ' + BOARD.area.name +
  ' ' + BOARD.grid.w + 'x' + BOARD.grid.h +
  ' 区域 ' + BOARD.area.x + ',' + BOARD.area.y +
  ' w' + BOARD.area.w + ' gap' + BOARD.area.gap +
  '，清单 ' + ASSET_LIST.length + ' 条' +
  '，图集 ' + Object.keys(FRAMES).length + ' 帧');
