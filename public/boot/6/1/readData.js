'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把地图和素材清单读成结构，登记到 data。
 *
 * 两个数据都从 config/ 下的 .js 来：小游戏读不到包内的独立文本文件，
 * 所以容器是 .js 里的字符串，解析工具照用不误。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');

/* ==================== 约定 ====================
 * 只管把数据读成结构，不认识字符是什么意思、不认识图片
 * 产出登记在 runtime 的 'data' 下，形状：
 *     {
 *       grid:   { w, h, rows },                    棋盘字符图
 *       assets: [ { name, type, path }, … ]         素材清单
 *     }
 * 任何一个数据模块读不到就降级成空，不让启动崩
 * ==============================================*/

// 地图字符图：内容是文本，容器是 .js
var MAP_TEXT = '';
try {
  MAP_TEXT = require('../../../../config/boards.js');
} catch (e) {
  console.error('[data] 地图模块读不到：' + ((e && e.message) || e));
}

// 素材清单
var ASSET_LIST = [];
try {
  ASSET_LIST = require('../../../../config/assets.js');
} catch (e) {
  console.error('[data] 清单模块读不到：' + ((e && e.message) || e));
}

var GRID = textToGrid.parse(MAP_TEXT);

runtime.set('data', {
  grid: GRID,
  assets: ASSET_LIST,
});

// 打点：网格多大、清单几条
console.log('[data] 网格 ' + GRID.w + 'x' + GRID.h +
  '，清单 ' + ASSET_LIST.length + ' 条');
