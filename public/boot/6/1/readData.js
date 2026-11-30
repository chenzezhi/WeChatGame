'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把地图文本和素材清单读成结构，登记到 data。
 *
 * 地图现在还是写死的；素材清单要真的从包里读。
 * 以后地图也改成读文件时，下面各步一行都不用动。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');
var textToRows = require('../../../support/textToRows.js');

/* ==================== 约定 ====================
 * 只管把文本读成结构，不认识字符是什么意思、不认识图片
 * 产出登记在 runtime 的 'data' 下，形状：
 *     {
 *       grid:   { w, h, rows },                    棋盘字符图
 *       assets: [ { name, type, path }, … ]         素材清单
 *     }
 * 读不到清单不报错退出：打日志、返回空表，让画面还能起来
 * ==============================================*/

// 临时地图：4 列 3 行
// g 草地   . 空地   （具体含义由第 3 小步决定）
var MAP_TEXT = [
  'gggg',
  'g..g',
  'ggg.',
].join('\n');

// 分包里的文件到底该怎么写路径，各版本不完全一致
// 依次试，第一个读得通的就用；同时把真实错误打出来，好定位
var CANDIDATES = [
  'public/assets/assets.tsv',
  '/public/assets/assets.tsv',
  './public/assets/assets.tsv',
  'assets.tsv',
];

// 把清单文本读成 [{ name, type, path }]
// 返回 数组；四种写法都读不到时返回空数组
function readAssetList() {
  var rows = null;

  for (var c = 0; c < CANDIDATES.length; c++) {
    try {
      rows = textToRows.load(CANDIDATES[c]);
      console.log('[data] 清单读到了：' + CANDIDATES[c]);
      break;
    } catch (e) {
      // 把平台给的原文打出来：file not found / permission 之类，一眼能分
      console.error('[data] 读不到 ' + CANDIDATES[c] + '：' +
        ((e && (e.errMsg || e.message)) || e));
      rows = null;
    }
  }

  // 全部失败：清单没有也不影响启动，只是没有图片
  if (!rows) return [];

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

// 读好就登记，后面几步从 'data' 取
var GRID = textToGrid.parse(MAP_TEXT);
var ASSET_LIST = readAssetList();

runtime.set('data', {
  grid: GRID,
  assets: ASSET_LIST,
});

// 打点：一眼看出网格多大、清单读了几条
console.log('[data] 网格 ' + GRID.w + 'x' + GRID.h +
  '，清单 ' + ASSET_LIST.length + ' 条');
