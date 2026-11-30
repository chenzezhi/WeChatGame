'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把地图文本和素材清单读成结构，登记到 data。
 *
 * 地图现在还是写死的；素材清单已经真的从包里读了。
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

// 素材清单，纯文本表格，空格分列
var ASSETS_FILE = 'public/assets/assets.tsv';

// 把清单文本读成 [{ name, type, path }]
// 返回 数组；读不到文件或列不对时返回空数组
function readAssetList() {
  var rows;

  // 文件不在分包里、路径写错，都在这里兜住
  try {
    rows = textToRows.load(ASSETS_FILE);
  } catch (e) {
    console.error('[data] 读不到素材清单：' + ASSETS_FILE);
    return [];
  }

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
runtime.set('data', {
  // grid: textToGrid.parse(MAP_TEXT),
  assets: readAssetList(),
});
