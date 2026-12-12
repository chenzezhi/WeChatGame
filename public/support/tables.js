'use strict';

/* ==================== 功能 ====================
 * 表 —— 从 config/tables.txt 读出所有"名字映射"，按段交给工具。
 *
 * 只做"读文件 + 切段 + 取一段"，不认识任何具体键名或符号。
 * 取不到就返回 undefined：缺配置是数据的问题，工具不兜底。
 * ==============================================*/

/* ==================== 用法 ====================
 * var tables = require('./tables.js');
 *
 * tables.get('布局')       → { x:'横坐标', y:'纵坐标', w:'宽', h:'高' }
 * tables.get('符号')       → { m:'expr', 音:'audio', … }
 * tables.processor('布局') → 'place'        （查段表：这一段交给谁）
 * tables.get('没这段')      → undefined
 * ==============================================*/

/* ==================== 约定 ====================
 * 文件路径固定 config/tables.txt
 * 一段 = 一个 @名字；段里每行是 键: 值
 * 值只取第一个（表里不需要多值，多值那是数据表的事）
 * 第一次取的时候读文件，之后走缓存
 * ==============================================*/

var readText = require('./readText.js');
var parser = require('./parse.js');   // 别叫 parse：parser.parse() 会让检查器误报

var FILE = 'config/tables.txt';

var cache = null;   // { 段名: { 键: 值 } }

// 读文件并切段；只读一次
function load() {
  if (cache) return cache;

  // parser.parse 返回 { grammar, rows: [{ block, key, value }] }
  var parsed = parser.parse(readText.load(FILE));
  var out = {};
  var rowIndex;

  for (rowIndex = 0; rowIndex < parsed.rows.length; rowIndex++) {
    var row = parsed.rows[rowIndex];

    // 不在任何 @段 里的行不要
    if (!row.block) continue;
    if (!out[row.block]) out[row.block] = {};

    // 值只取第一个：表里不需要多值
    out[row.block][row.key] = String(row.value).split(parsed.grammar.valueSeparator)[0].trim();
  }

  cache = out;
  return cache;
}

// 取一段；没有这一段返回 undefined
function get(name) {
  return load()[name];
}

// 查某一段该交给谁（读段表）
// name - 段名
// 返回 处理器名，没配返回 undefined
function processor(name) {
  var map = get('段');
  if (!map) return undefined;
  return map[name];
}

// 清缓存（改完表想立刻生效时用）
function reload() {
  cache = null;
}

module.exports = {
  FILE: FILE,
  load: load,
  get: get,
  processor: processor,
  reload: reload,
};
