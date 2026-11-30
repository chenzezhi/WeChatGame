'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把棋盘和素材读成结构，登记到 data。
 *
 * 数据是纯文本（表格字符串），放在 config/*.txt 里。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToGrid = require('../../../support/textToGrid.js');
var textToRows = require('../../../support/textToRows.js');
var splitAtlas = require('../../../support/splitAtlas.js');

/* ==================== 约定 ====================
 * 第一层  纯文本表格（.txt）—— 换容器只动这一层
 * 第二层  二维数组             —— textToRows.load / parse
 * 第三层  业务结构             —— 按表头列名取值
 * 读不到 txt 时，暂时退回同名的 .js（内容是同一张表）
 * 这个兜底只是验证期用的，确认 txt 能读之后删掉
 * ==============================================*/

// 按表头取列号，找不到返回 -1
function col(header, name) {
  return header ? header.indexOf(name) : -1;
}

// 读一张表，返回二维数组
// txtPath - 包内相对路径，例如 'config/boards.txt'
// jsPath  - 兜底模块路径
// label   - 报错时显示的名字
// 返回 二维数组，第 0 行是表头；都读不到就返回空数组
function readRows(txtPath, jsPath, label) {
  // 首选：真的去读文本文件
  try {
    return textToRows.load(txtPath);
  } catch (e) {
    console.error('[data] ' + label + ' 文本读不到：' +
      ((e && (e.errMsg || e.message)) || e));
  }

  // 兜底：读同名的 .js（内容是同一张表）
  try {
    return textToRows.parse(require(jsPath));
  } catch (e2) {
    console.error('[data] ' + label + ' 兜底也读不到：' + ((e2 && e2.message) || e2));
  }

  return [];
}

// 棋盘表 → { grid, area }
// rows - 二维数组，第 0 行表头，第 1 行是第一块棋盘
function parseBoard(rows) {
  var empty = { grid: textToGrid.parse(''), area: { x: 0.5, y: 0.5, w: 0.8, gap: 0, name: '' } };
  if (!rows || rows.length < 2) return empty;

  var header = rows[0] || [];
  var r = rows[1];

  var iX = col(header, 'x');
  var iY = col(header, 'y');
  var iW = col(header, 'w');
  var iGap = col(header, 'gap');
  var iLayout = col(header, '布局');
  var iName = col(header, '名字');

  if (iLayout < 0) {
    console.error('[data] 棋盘表缺列：布局');
    return empty;
  }

  // 布局：一行一个字符串，用 / 分行
  var layout = String(r[iLayout] || '').split('/').join('\n');

  return {
    grid: textToGrid.parse(layout),
    area: {
      x: iX >= 0 ? Number(r[iX]) : 0.5,
      y: iY >= 0 ? Number(r[iY]) : 0.5,
      w: iW >= 0 ? Number(r[iW]) : 0.8,
      gap: iGap >= 0 ? Number(r[iGap]) : 0,
      name: iName >= 0 ? r[iName] : '',
    },
  };
}

// 素材表 → 对象数组
// rows - 二维数组，第 0 行表头
function parseAssets(rows) {
  var list = [];
  if (!rows || rows.length < 2) return list;

  var header = rows[0] || [];
  var iName = col(header, '名字');
  var iType = col(header, '类型');
  var iPath = col(header, '路径');

  if (iName < 0 || iType < 0 || iPath < 0) {
    console.error('[data] 素材清单缺列，需要：名字 / 类型 / 路径');
    return list;
  }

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

// 人物表 → 对象
// rows - 二维数组，第 0 行表头
function parsePlayer(rows) {
  var empty = { name: '', img: '', speed: 2, path: [] };
  if (!rows || rows.length < 2) return empty;

  var header = rows[0] || [];
  var r = rows[1];

  var iName = col(header, '名字');
  var iImg = col(header, '图');
  var iSpeed = col(header, '速度');
  var iPath = col(header, '路径');

  // 路径：用中划线隔开的格子编号
  var path = [];
  if (iPath >= 0) {
    var parts = String(r[iPath] || '').split('-');
    for (var i = 0; i < parts.length; i++) {
      var n = Number(parts[i]);
      if (n > 0) path.push(n);
    }
  }

  return {
    name: iName >= 0 ? r[iName] : '',
    img: iImg >= 0 ? r[iImg] : '',
    speed: iSpeed >= 0 ? Number(r[iSpeed]) : 2,   // 单位：每秒走几格
    path: path,
  };
}

var BOARD_ROWS = readRows('config/boards.txt', '../../../../config/boards.js', '棋盘');
var ASSET_ROWS = readRows('config/assets.txt', '../../../../config/assets.js', '素材清单');
var PLAYER_ROWS = readRows('config/player.txt', '../../../../config/player.js', '人物');

// 图集：不是表格，走原来的路
var ATLAS_DATA = null;
try {
  ATLAS_DATA = require('../../../../config/atlas/gameMap.js');
} catch (e) {
  console.error('[data] 图集读不到：' + ((e && e.message) || e));
}

var BOARD = parseBoard(BOARD_ROWS);
var ASSET_LIST = parseAssets(ASSET_ROWS);
var PLAYER = parsePlayer(PLAYER_ROWS);
var FRAMES = ATLAS_DATA ? splitAtlas.parse(ATLAS_DATA) : {};

runtime.set('data', {
  grid: BOARD.grid,
  area: BOARD.area,
  assets: ASSET_LIST,
  player: PLAYER,
  frames: FRAMES,
});

// 打点：一眼看出数据读成什么样
console.log('[data] 棋盘 ' + BOARD.area.name +
  ' ' + BOARD.grid.w + 'x' + BOARD.grid.h +
  ' 区域 ' + BOARD.area.x + ',' + BOARD.area.y +
  ' w' + BOARD.area.w + ' gap' + BOARD.area.gap +
  '，清单 ' + ASSET_LIST.length + ' 条' +
  '，人物 ' + PLAYER.name + ' 路径 ' + PLAYER.path.join('-') +
  '，图集 ' + Object.keys(FRAMES).length + ' 帧');
