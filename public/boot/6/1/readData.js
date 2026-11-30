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

// 探针：.tsv 这种后缀的表格文件在不在包里
// 现在清单已经改用 .js，这一行只为搞清楚"表格数据能不能用"
// 结论出来之后删掉
function probeTableFile() {
  var paths = [
    'public/assets/assets.tsv',
    '/public/assets/assets.tsv',
    './public/assets/assets.tsv',
  ];

  for (var i = 0; i < paths.length; i++) {
    try {
      var rows = textToRows.load(paths[i]);
      console.log('[data] 表格读到了：' + paths[i] + '，' + rows.length + ' 行');
      return;
    } catch (e) {
      console.error('[data] 表格读不到 ' + paths[i] + '：' +
        ((e && (e.errMsg || e.message)) || e));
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
