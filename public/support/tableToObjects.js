'use strict';

/* ==================== 功能 ====================
 * 二维数组 → 对象数组
 *
 * 表头当键，每行一个对象。只做这一件事，不管表里是什么内容。
 * ==============================================*/

/* ==================== 用法 ====================
 * var tableToObjects = require('./tableToObjects.js');
 *
 * var rows = textToRows.parse('# 名字 类型\nbg image a.jpg');
 * var list = tableToObjects.toObjects(rows);
 *
 *     list[0]  → { 名字: 'bg', 类型: 'image' }
 * ==============================================*/

/* ==================== 约定 ====================
 * 第 0 行是表头；表头为空的列直接跳过
 * 值一律保留字符串，不猜类型：数字、布尔由调用方自己转
 * 整行都是空的行不产出对象
 * 列数比表头少的行，缺的格子当空字符串
 * ==============================================*/

// 二维数组 → 对象数组
// rows - 二维数组，第 0 行是表头
// 返回 [{ 列名: 值, … }, …]
function toObjects(rows) {
  var out = [];
  if (!rows || rows.length < 2) return out;

  var header = rows[0] || [];

  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r) continue;

    var o = {};
    var filled = 0;

    for (var c = 0; c < header.length; c++) {
      var k = header[c];
      if (!k) continue;

      var v = r[c] === undefined ? '' : r[c];
      o[k] = v;

      if (v !== '') filled++;
    }

    // 整行空：不产出
    if (filled) out.push(o);
  }

  return out;
}

module.exports = {
  toObjects: toObjects,
};
