'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把数据文件读成对象数组，登记到 data。
 *
 * 怎么用：scene.js 里 require 一次；行放在 runtime 的 'data' 下（{ rows }）。
 * 约定：数据文件导出对象数组；这里只读进来，不认识任何字段的含义。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');

// 数据文件清单：加一份数据就加一行
var FILES = [
  require('../../../../data/background.js'),
  require('../../../../data/board.js'),
  require('../../../../data/shop.js'),
  require('../../../../data/player.js'),
  require('../../../../data/sound.js'),
  require('../../../../data/wire.js'),
];

// 一份接一份铺平成同一个数组
var rows = [];

for (var i = 0; i < FILES.length; i++) {
  var list = FILES[i];

  if (!list || !list.length) {
    console.error('[data] file ' + i + ' has no rows');
    continue;
  }

  for (var k = 0; k < list.length; k++) rows.push(list[k]);
}

runtime.set('data', { rows: rows });

console.log('[data] ' + rows.length + ' rows');
