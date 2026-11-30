'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把棋盘和素材读成结构，登记到 data。
 *
 * 数据都是"文本 + 固定格式"，只是容器在 config/*.js 里。
 * 换容器（.js / .txt）只影响怎么拿到那段文本，下面一行都不用动。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');
var textToRows = require('../../../support/textToRows.js');
var textToObject = require('../../../support/textToObject.js');
var splitAtlas = require('../../../support/splitAtlas.js');

/* ==================== 约定 ====================
 * 第一层  文本（表格 / 键值对 / 字符图）—— 容器换来换去只动这一层
 * 第二层  二维数组 / 对象 / 网格          —— textToRows / textToObject / textToGrid
 * 第三层  业务结构                        —— 按表头列名或键名取值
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

// 棋盘区域文本 → 数字对象
// text - 键值对文本，形如 'x = 0.5\ny = 0.5\nw = 0.8\ngap = 0.12'
// 返回 把每个值能转成数字的就转，转不了保留原文字
//      不在代码里列字段：数据里加新参数，这里不用动
function parseArea(text) {
  var o = textToObject.parse(text || '');
  var out = {};

  for (var k in o) {
    if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
    var v = Number(o[k]);
    out[k] = isNaN(v) ? o[k] : v;
  }

  return out;
}

// 素材清单文本 → 对象数组
// text - 表格字符串，第 0 行是表头
// 返回 [{ name, type, path }, …]；列名对不上时返回空数组
function parseAssets(text) {
  if (!text) return [];

  var rows = textToRows.parse(text);
  var header = rows[0] || [];
  var iName = header.indexOf('名字');
  var iType = header.indexOf('类型');
  var iPath = header.indexOf('路径');

  // 列名对不上就没法取，直接放弃，别读出一堆 undefined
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

// 棋盘：一个模块里装两份文本
var BOARD = readModule('../../../../config/boards.js', '棋盘', {});
var ASSETS_TEXT = readModule('../../../../config/assets.js', '素材清单', '');
var ATLAS_DATA = readModule('../../../../config/atlas/gameMap.js', '图集', null);

var GRID = textToGrid.parse(BOARD.grid || '');
var AREA = parseArea(BOARD.area);
var ASSET_LIST = parseAssets(ASSETS_TEXT);
var FRAMES = ATLAS_DATA ? splitAtlas.parse(ATLAS_DATA) : {};

runtime.set('data', {
  grid: GRID,
  area: AREA,
  assets: ASSET_LIST,
  frames: FRAMES,
});

// 打点：一眼看出数据读成什么样
console.log('[data] 网格 ' + GRID.w + 'x' + GRID.h +
  '，区域 ' + AREA.x + ',' + AREA.y + ' w' + AREA.w + ' gap' + AREA.gap +
  '，清单 ' + ASSET_LIST.length + ' 条' +
  '，图集 ' + Object.keys(FRAMES).length + ' 帧');
