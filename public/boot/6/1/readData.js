'use strict';

/* ==================== 功能 ====================
 * 第 6 步 1 读数据 —— 把所有数据表读成一种东西：对象数组。
 *
 * 棋盘、人物、素材、界面控件，对这一步来说没有区别，
 * 都是一行数据 + 一个类型，读出来都是对象。
 * 谁是什么类型、该怎么用，是后面几步的事。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var textToRows = require('../../../support/textToRows.js');
var textToObject = require('../../../support/textToObject.js');
var readText = require('../../../support/readText.js');
var tableToObjects = require('../../../support/tableToObjects.js');
var expandRows = require('../../../support/expandRows.js');
var expandAlias = require('../../../support/expandAlias.js');
var splitAtlas = require('../../../support/splitAtlas.js');

/* ==================== 约定 ====================
 * 两种表：文本表（.txt）走管道四步；对象表（.js）只做最后一步
 * 管道固定四步：读表 → 别名替换 → 行展开 → 按模板合并
 * 表里没写的字段用模板默认值；空字符串也算没写
 * 只管把数据读成对象，不认识任何一个字段的含义
 * 产出登记在 runtime 的 'data' 下：
 *     { rows: [ 对象… ], frames: { 帧名: 矩形 } }
 * ==============================================*/

var OBJECT_DIR = 'config/objects';
var OBJECT_INDEX = '../../../../config/objects/index.js';
var OBJECT_LIST = 'config/objects/list.txt';
var TEMPLATE_FILE = 'config/templates.txt';
var ALIAS_FILE = 'config/alias.txt';
var ATLAS_INDEX = '../../../../config/atlas/index.js';
var ATLAS_FILE = '../../../../config/atlas/gameMap.js';   // 没有注册表时的兜底

// 读模板：类型 → { 字段: 默认值 }
// 类型写 * 的是公共字段
function readTemplates() {
  var out = {};
  var rows;

  try {
    rows = textToRows.load(TEMPLATE_FILE);
  } catch (e) {
    console.error('[data] 模板读不到：' + TEMPLATE_FILE);
    return out;
  }

  // 第 0 行是表头：类型 / 字段 / 默认值
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r || !r[0] || !r[1]) continue;

    if (!out[r[0]]) out[r[0]] = {};
    out[r[0]][r[1]] = r[2] === undefined ? '' : r[2];
  }

  return out;
}

// 模板 + 行 → 完整对象
// 层叠顺序：公共字段 → 该类型字段 → 行数据；空字符串算没写
// row - 表里读出来的一行（字符串值）
// tpl - 模板表
function mergeRow(row, tpl) {
  var obj = {};
  var layers = [tpl['*'], tpl[row['类型']], row];
  var i;
  var k;

  for (i = 0; i < layers.length; i++) {
    var layer = layers[i];
    if (!layer) continue;

    for (k in layer) {
      if (!Object.prototype.hasOwnProperty.call(layer, k)) continue;
      if (layer[k] === '') continue;
      obj[k] = layer[k];
    }
  }

  return obj;
}

// 读一张表 → 对象数组（已合并模板）
// path - 包内相对路径
// tpl  - 模板表
function readOneTable(path, tpl) {
  var rows;

  try {
    rows = textToRows.load(path);
  } catch (e) {
    console.error('[data] 表读不到：' + path + '：' +
      ((e && (e.errMsg || e.message)) || e));
    return [];
  }

  // 管道：读表 → 别名替换 → 行展开 → 转对象 → 合并模板
  expandAlias(rows, ALIAS);
  rows = expandRows.expand(rows);

  var list = tableToObjects.toObjects(rows);
  var out = [];

  for (var i = 0; i < list.length; i++) out.push(mergeRow(list[i], tpl));

  return out;
}

// 按 list.txt 把所有表读出来合成一个数组
// 加一张表 = 目录里建文件 + list.txt 加一行
function readAllTables(tpl) {
  var list;

  try {
    list = textToRows.load(OBJECT_LIST);
  } catch (e) {
    console.error('[data] 表清单读不到：' + OBJECT_LIST);
    return [];
  }

  var out = [];
  var i;
  var k;

  // 第 0 行是表头，从第 1 行开始是登记项
  for (i = 1; i < list.length; i++) {
    var row = list[i];
    var name = row && row[0] ? String(row[0]).trim() : '';
    if (!name) continue;

    var part = readOneTable(OBJECT_DIR + '/' + name + '.txt', tpl);
    for (k = 0; k < part.length; k++) out.push(part[k]);
  }

  return out;
}

// 读对象表：文件本身就是对象数组，不走解析管道
// 只做一件事：套上模板默认值（数据里没写的字段）
// tpl - 模板表
// 返回 对象数组；没有 index.js 就是空数组（老项目只有文本表）
function readObjectTables(tpl) {
  var tables;

  try {
    tables = require(OBJECT_INDEX);
  } catch (e) {
    return [];
  }

  var out = [];
  var name;
  var i;

  for (name in tables) {
    if (!Object.prototype.hasOwnProperty.call(tables, name)) continue;

    var list = tables[name];
    if (!list || !list.length) continue;

    for (i = 0; i < list.length; i++) {
      var o = list[i];

      // 没有类型就选不到模板，等于这行不存在
      if (!o || !o['类型']) {
        console.error('[data] 对象表 ' + name + ' 第 ' + (i + 1) + ' 项缺 类型，跳过');
        continue;
      }

      out.push(mergeRow(o, tpl));
    }
  }

  return out;
}

// 别名表：管道最前面的一层。读不到就是空表，等于没别名
var ALIAS = {};

try {
  ALIAS = textToObject.parse(readText.load(ALIAS_FILE));
} catch (e) {
  ALIAS = {};
}

var TEMPLATES = readTemplates();
// 文本表走管道，对象表直接套模板；两边的行合成同一个数组
var ROWS = readAllTables(TEMPLATES).concat(readObjectTables(TEMPLATES));

// 读图集：注册表里每一项，值可能是模块（已经解析好），也可能是 json 路径
// 帧全部合并进同一个表：别处只认 帧名，不关心它来自哪个图集
// 返回 { 帧名: { x, y, w, h, rotated } }
function readAtlases() {
  var out = {};
  var tables;
  var name;

  try {
    tables = require(ATLAS_INDEX);
  } catch (e) {
    // 没有注册表：退回单个图集
    try {
      return splitAtlas.parse(require(ATLAS_FILE));
    } catch (e2) {
      console.error('[data] 图集读不到：' + ((e2 && e2.message) || e2));
      return out;
    }
  }

  for (name in tables) {
    if (!Object.prototype.hasOwnProperty.call(tables, name)) continue;

    var src = tables[name];
    var data = src;
    var frames;
    var k;

    // 字符串 = 运行时读文本再解析（小程序端的 require 不认拼出来的路径）
    if (typeof src === 'string') {
      try {
        data = JSON.parse(readText.load(src));
      } catch (e3) {
        console.error('[data] 图集读不到：' + name + ' → ' + src + '：' + ((e3 && e3.message) || e3));
        continue;
      }
    }

    frames = splitAtlas.parse(data);

    for (k in frames) {
      if (!Object.prototype.hasOwnProperty.call(frames, k)) continue;
      if (out[k]) console.error('[data] 帧名重复：' + k + '（来自图集 ' + name + '）');
      out[k] = frames[k];
    }
  }

  return out;
}

// 图集：不是表格，走注册表
var FRAMES = readAtlases();

runtime.set('data', {
  rows: ROWS,
  frames: FRAMES,
});

// 打点：一眼看出读了多少对象、各类型几个、多少帧
var counts = {};
var n;

for (n = 0; n < ROWS.length; n++) {
  var t = ROWS[n]['类型'] || '?';
  counts[t] = (counts[t] || 0) + 1;
}

var summary = [];
for (var key in counts) summary.push(key + ' ' + counts[key]);

console.log('[data] 对象 ' + ROWS.length + ' 个（' + summary.join('，') +
  '），图集 ' + Object.keys(FRAMES).length + ' 帧');
