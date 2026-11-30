'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把地图文本和素材清单读成结构，登记到 data。
 *
 * 地图现在还是写死的；素材清单从 config/assets.js 来。
 * 以后地图也改成数据文件时，下面各步一行都不用动。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');
var textToRows = require('../../../support/textToRows.js');
// 清单模块：读不到就降级成空表，不能因为一个文件把启动搞崩
// config/ 在项目根，跟 public/ 平级，所以向上四层
var ASSET_LIST = [];
try {
  ASSET_LIST = require('../../../../config/assets.js');
} catch (e) {
  console.error('[data] 清单模块读不到：' + ((e && e.message) || e));
}

if (!ASSET_LIST || !ASSET_LIST.length) {
  console.error('[data] 清单为空');
}

/* ==================== 约定 ====================
 * 只管把数据读成结构，不认识字符是什么意思、不认识图片
 * 产出登记在 runtime 的 'data' 下，形状：
 *     {
 *       grid:   { w, h, rows },                    棋盘字符图
 *       assets: [ { name, type, path }, … ]         素材清单
 *     }
 * 读不到表格数据不报错退出：打日志、跳过，让画面还能起来
 * ==============================================*/

// 临时地图：4 列 3 行
// g 草地   . 空地   （具体含义由第 3 小步决定）
var MAP_TEXT = [
  'gggg',
  'g..g',
  'ggg.',
].join('\n');

// 探针：搞清楚“包内文本文件”到底能不能读
// 第一步先读 game.json —— 它一定在包里，用来区分两种情况：
//   读得到 game.json，读不到 .tsv  →  .tsv 被打包器丢了
//   两个都读不到                →  readFileSync 根本读不了包内文件
// 结论出来之后删掉
function probeTableFile() {
  // 先测“包内文件能不能读”
  try {
    var s = textToRows.load('game.json');
    console.log('[data] 探针：包内文件可读（game.json 读到了 ' + s.length + ' 行）');
  } catch (e) {
    console.error('[data] 探针：包内文件读不了 game.json：' +
      ((e && (e.errMsg || e.message)) || e));
    return;   // 连 game.json 都读不到，后面的就没必要试了
  }

  // 再测 .tsv 到底在不在包里
  var paths = [
    'public/assets/assets.tsv',
    '/public/assets/assets.tsv',
    './public/assets/assets.tsv',
  ];

  for (var i = 0; i < paths.length; i++) {
    try {
      var rows = textToRows.load(paths[i]);
      console.log('[data] 探针：tsv 读到了 ' + paths[i] + '，' + rows.length + ' 行');
      return;
    } catch (e2) {
      console.error('[data] 探针：tsv 读不到 ' + paths[i] + '：' +
        ((e2 && (e2.errMsg || e2.message)) || e2));
    }
  }
}

var GRID = textToGrid.parse(MAP_TEXT);

runtime.set('data', {
  grid: GRID,
  assets: ASSET_LIST,
});

// 打点：网格多大、清单几条
console.log('[data] 网格 ' + GRID.w + 'x' + GRID.h +
  '，清单 ' + ASSET_LIST.length + ' 条');

probeTableFile();
