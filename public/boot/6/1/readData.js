'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把数据文件读成对象数组，登记到 data。
 *
 * 怎么用：scene.js 里 require 一次；行放在 runtime 的 'data' 下（{ rows }）。
 * 约定：数据文件可以是数组，也可以是"公共 + 差异"的组（展开交给 expandCommon）；
 *       这里只读进来，不认识任何字段的含义。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var expandCommon = require('../../../support/expandCommon.js');

// 数据文件清单：加一份数据就加一行
var FILES = [
  require('../../../../data/background.js'),
  require('../../../../data/board.js'),
  require('../../../../data/shop.js'),
  require('../../../../data/pool.js'),
  require('../../../../data/campfire.js'),
  require('../../../../data/monsters.js'),
  require('../../../../data/waves.js'),
  require('../../../../data/weapons.js'),
  require('../../../../data/bullet.js'),
  require('../../../../data/cards.js'),
  require('../../../../data/cardBase.js'),
  require('../../../../data/hud.js'),
  require('../../../../data/player.js'),
  require('../../../../data/sound.js'),
  require('../../../../data/wire.js'),
];

// 一份接一份铺平成同一个数组
var rows = [];

for (var i = 0; i < FILES.length; i++) {
  var part = expandCommon.expand(FILES[i]);

  for (var k = 0; k < part.length; k++) rows.push(part[k]);
}

runtime.set('data', { rows: rows });

console.log('[data] ' + rows.length + ' rows');
