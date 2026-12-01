'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把棋盘和素材读成结构，登记到 data。
 *
 * 数据是纯文本表格，放在 config/*.txt 里。
 * 表格怎么变对象交给 support/tableToObjects.js，这里只管"取哪几列、转成什么形状"。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');
var textToRows = require('../../../support/textToRows.js');
var tableToObjects = require('../../../support/tableToObjects.js');
var expandRows = require('../../../support/expandRows.js');
var expandAlias = require('../../../support/expandAlias.js');
var textToObject = require('../../../support/textToObject.js');
var readText = require('../../../support/readText.js');
var splitAtlas = require('../../../support/splitAtlas.js');

/* ==================== 约定 ====================
 * 第一层  纯文本表格（.txt）—— 换容器只动这一层
 * 第二层  对象数组           —— tableToObjects
 * 第三层  业务结构           —— 取列、转数字、分行
 * 产出登记在 runtime 的 'data' 下：
 *     {
 *       grid:   { w, h, rows },                  棋盘布局
 *       area:   { x, y, w, gap, name },          棋盘区域（x/y 是中心点）
 *       assets: [ { name, type, path }, … ]      素材清单
 *       player: { name, img, speed, path },      人物
 *       frames: { 帧名: {x,y,w,h} }              图集帧表
 *     }
 * 任何一个数据读不到就降级成空，不让启动崩
 * ==============================================*/

var BOARD_FILE = 'config/boards.txt';
var ASSETS_FILE = 'config/assets.txt';
var PLAYER_FILE = 'config/player.txt';
var OBJECT_DIR = 'config/objects';
var OBJECT_LIST = 'config/objects/list.txt';
var ALIAS_FILE = 'config/alias.txt';
var ATLAS_FILE = '../../../../config/atlas/gameMap.js';

// 别名表：管道最前面的一层。读不到就是空表，等于没别名
var ALIAS = {};

try {
  ALIAS = textToObject.parse(readText.load(ALIAS_FILE));
} catch (e) {
  ALIAS = {};
}

// 数字兜底：转不出来就用默认值
// v - 任意值
// d - 默认值
function num(v, d) {
  var n = Number(v);
  return isNaN(n) ? d : n;
}

// 读一张表 → 对象数组
// path  - 包内相对路径，例如 'config/boards.txt'
// label - 报错时显示的名字
// 返回 [{ 列名: 值 }, …]；读不到就返回空数组
function readTable(path, label) {
  var rows;

  try {
    rows = textToRows.load(path);
  } catch (e) {
    console.error('[data] ' + label + '读不到：' + ((e && (e.errMsg || e.message)) || e));
    return [];
  }

  expandAlias(rows, ALIAS);
  return tableToObjects.toObjects(rows);
}

// 读一张对象表：读 → 别名 → 展开 → 转对象
// path - 包内相对路径
// 返回 对象数组；读不到返回空数组
function readOneObjectTable(path) {
  var rows;

  try {
    rows = textToRows.load(path);
  } catch (e) {
    console.error('[data] 对象表读不到：' + path + '：' +
      ((e && (e.errMsg || e.message)) || e));
    return [];
  }

  expandAlias(rows, ALIAS);
  return tableToObjects.toObjects(expandRows.expand(rows));
}

// 按 list.txt 里登记的名字，把所有对象表读出来合成一个数组
// 加一张对象表 = 目录里建文件 + list.txt 加一行，代码不动
// 返回 对象数组（多张表按登记顺序拼在一起）
function readObjectTables() {
  var list;

  try {
    list = textToRows.load(OBJECT_LIST);
  } catch (e) {
    console.error('[data] 对象表清单读不到：' + OBJECT_LIST);
    return [];
  }

  var out = [];
  var i;

  // 第 0 行是表头，从第 1 行开始是登记项
  for (i = 1; i < list.length; i++) {
    var row = list[i];
    var name = row && row[0] ? String(row[0]).trim() : '';
    if (!name) continue;

    var part = readOneObjectTable(OBJECT_DIR + '/' + name + '.txt');
    for (var k = 0; k < part.length; k++) out.push(part[k]);
  }

  return out;
}

// 棋盘表 → { grid, area }
// list - 对象数组，第 1 个是第一块棋盘
function parseBoard(list) {
  var b = list[0];

  if (!b) {
    return {
      grid: textToGrid.parse(''),
      area: { x: 0.5, y: 0.5, w: 0.8, gap: 0, name: '' },
    };
  }

  return {
    // 布局：用 / 分行
    grid: textToGrid.parse(String(b['布局'] || '').split('/').join('\n')),
    area: {
      x: num(b['x'], 0.5),
      y: num(b['y'], 0.5),
      w: num(b['w'], 0.8),
      gap: num(b['gap'], 0),
      name: b['名字'] || '',
    },
  };
}

// 素材表 → [{ name, type, path }, …]
function parseAssets(list) {
  var out = [];

  for (var i = 0; i < list.length; i++) {
    var o = list[i];
    if (!o['名字']) continue;

    out.push({
      name: o['名字'],
      type: o['类型'],
      path: o['路径'],
    });
  }

  return out;
}

// 人物表 → { name, img, speed, path }
// 路径用中划线隔开：1-2-3
function parsePlayer(list) {
  var p = list[0] || {};

  var path = String(p['路径'] || '').split('-');
  var nums = [];

  for (var i = 0; i < path.length; i++) {
    var n = Number(path[i]);
    if (n > 0) nums.push(n);
  }

  return {
    name: p['名字'] || '',
    img: p['图'] || '',
    speed: num(p['速度'], 2),   // 单位：每秒走几格
    path: nums,
  };
}

// 图集：不是表格，走原来的路
function readAtlas() {
  try {
    return splitAtlas.parse(require(ATLAS_FILE));
  } catch (e) {
    console.error('[data] 图集读不到：' + ((e && e.message) || e));
    return {};
  }
}

var BOARD = parseBoard(readTable(BOARD_FILE, '棋盘'));
var ASSET_LIST = parseAssets(readTable(ASSETS_FILE, '素材清单'));
var PLAYER = parsePlayer(readTable(PLAYER_FILE, '人物'));
var OBJECTS = readObjectTables();
var FRAMES = readAtlas();

runtime.set('data', {
  grid: BOARD.grid,
  area: BOARD.area,
  assets: ASSET_LIST,
  player: PLAYER,
  objects: OBJECTS,
  frames: FRAMES,
});

// 打点：一眼看出数据读成什么样
console.log('[data] 棋盘 ' + BOARD.area.name +
  ' ' + BOARD.grid.w + 'x' + BOARD.grid.h +
  ' 区域 ' + BOARD.area.x + ',' + BOARD.area.y +
  ' w' + BOARD.area.w + ' gap' + BOARD.area.gap +
  '，清单 ' + ASSET_LIST.length + ' 条' +
  '，人物 ' + PLAYER.name + ' 速度' + PLAYER.speed + ' 路径 ' + PLAYER.path.join('-') +
  '，对象 ' + OBJECTS.length + ' 个' +
  '，图集 ' + Object.keys(FRAMES).length + ' 帧');
