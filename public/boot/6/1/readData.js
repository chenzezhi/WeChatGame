'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把地图和素材清单读成结构，登记到 data。
 *
 * 数据都是"文本 + 固定格式"，只是容器在 config/*.js 里。
 * 换容器（.js / .txt / .tsv）只影响怎么拿到那段文本，下面一行都不用动。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');
var textToRows = require('../../../support/textToRows.js');
var splitAtlas = require('../../../support/splitAtlas.js');

/* ==================== 约定 ====================
 * 第一层  文本（表格字符串 / 字符图）—— 容器换来换去只动这一层
 * 第二层  二维数组 / 网格            —— textToRows.parse / textToGrid.parse
 * 第三层  对象数组                    —— 按表头列名取值
 * 只管把数据读成结构，不认识字符是什么意思、不认识图片
 * 产出登记在 runtime 的 'data' 下：
 *     { grid: { w, h, rows }, assets: [ { name, type, path }, … ] }
 * 任何一个数据读不到就降级成空，不让启动崩
 * ==============================================*/

// 拿文本：容器是 .js，读不到就是空字符串
function readText(path, label) {
  try {
    return require(path);
  } catch (e) {
    console.error('[data] ' + label + '读不到：' + ((e && e.message) || e));
    return '';
  }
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

  // 第 0 行是表头，从第 1 行开始是数据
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

var MAP_TEXT = readText('../../../../config/boards.js', '地图');
var ASSETS_TEXT = readText('../../../../config/assets.js', '素材清单');

// 图集帧表：数据是 Cocos 的压缩数组，交给 splitAtlas 挖出 name + rect
var ATLAS_DATA = null;
try {
  ATLAS_DATA = require('../../../../config/atlas/gameMap.js');
} catch (e) {
  console.error('[data] 图集数据读不到：' + ((e && e.message) || e));
}

var GRID = textToGrid.parse(MAP_TEXT);
var ASSET_LIST = parseAssets(ASSETS_TEXT);
var FRAMES = ATLAS_DATA ? splitAtlas.parse(ATLAS_DATA) : {};

runtime.set('data', {
  grid: GRID,
  assets: ASSET_LIST,
  frames: FRAMES,
});

// 打点：网格多大、清单几条、图集多少帧
console.log('[data] 网格 ' + GRID.w + 'x' + GRID.h +
  '，清单 ' + ASSET_LIST.length + ' 条' +
  '，图集 ' + Object.keys(FRAMES).length + ' 帧');
