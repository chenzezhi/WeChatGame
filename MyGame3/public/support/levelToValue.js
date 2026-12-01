'use strict';

/* ==================== 功能 ====================
 * 等级 → 数值（成长曲线）
 *
 * 给一个等级，按配置里的规律算出对应的数值。
 * 不读文件、不碰画面：配置从哪来它不管，只负责算。
 * ==============================================*/

/* ==================== 用法 ====================
 * var levelToValue = require('./levelToValue.js');
 *
 * 输入（配置，一般是 .kv 读出来的对象，值都是字符串）
 *     { 模式: '固定', 值: '100' }
 *     { 模式: '表',   值: '10 15 25 40' }
 *     { 模式: '线性', 起步: '10', 每级: '5' }
 *     { 模式: '指数', 起步: '10', 每级乘: '1.6' }
 *
 * 用法
 *     var dmg = levelToValue.create({ 模式: '线性', 起步: '10', 每级: '5' });
 *     dmg.at(1)   → 10
 *     dmg.at(3)   → 20
 *     dmg.at(5)   → 30
 *
 * 四种模式对照（都问 3 级）
 *     固定   { 模式:'固定', 值:'100' }                 → 100
 *     表     { 模式:'表', 值:'10 15 25 40' }           → 25
 *     线性   { 模式:'线性', 起步:'10', 每级:'5' }      → 20
 *     指数   { 模式:'指数', 起步:'10', 每级乘:'1.6' }  → 25.6
 * ==============================================*/

/* ==================== 约定 ====================
 * 等级从 1 开始，单位 级
 * 表模式超出末尾时，取最后一个值（不报错、不外推）
 * 模式不认识时按固定处理，返回配置里的 值（没有就是 0）
 * ==============================================*/

// 按配置生成一个查询器
// config - 对象，键是中文（模式 / 值 / 起步 / 每级 / 每级乘），值是字符串或数字
// 返回 { at(等级) → 数值 }
function create(config) {
  var c = config || {};
  var mode = String(c['模式'] || '固定');

  // 表模式：先把空格分隔的字符串拆成数字数组，只拆一次
  var table = mode === '表' ? toNumbers(c['值']) : null;

  // 固定模式的返回值
  var fixed = num(c['值']);

  // 线性 / 指数模式的参数
  var start = num(c['起步']);
  var step = num(c['每级']);
  var mul = num(c['每级乘']);

  // 查询：给等级，返回数值
  // level - 从 1 开始，单位 级
  // 返回 数值（不是字符串）
  function at(level) {
    var n = Math.max(1, Math.floor(num(level)));

    if (mode === '表') return table.length ? table[Math.min(n, table.length) - 1] : 0;
    if (mode === '线性') return start + step * (n - 1);
    if (mode === '指数') return start * Math.pow(mul || 1, n - 1);

    // 固定，或不认识的模式
    return fixed;
  }

  return { at: at };
}

// 把 '10 15 25 40' 这种字符串拆成数字数组
// text - 空格分隔的字符串，也接受数组
// 返回 数字数组，例如 [10, 15, 25, 40]
function toNumbers(text) {
  if (Array.isArray(text)) return text.map(num);

  var body = String(text === undefined || text === null ? '' : text).trim();
  if (!body) return [];

  return body.split(/[ \t]+/).map(num);
}

// 转成数字
// v - 字符串或数字
// 返回 数字；转不出来给 0
function num(v) {
  var x = Number(v);
  return isNaN(x) ? 0 : x;
}

module.exports = {
  create: create,
};
