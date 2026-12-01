'use strict';

/* ==================== 功能 ====================
 * 文本 → 字符网格
 *
 * 把一块字符图读成"几行、每行几个字符"，同时告诉你宽高。
 * 只认形状，不认内容：x 是树还是石头、. 是路还是水，全都不管。
 * ==============================================*/

/* ==================== 用法 ====================
 * var textToGrid = require('./textToGrid.js');
 *
 * 输入（一块字符图，每行一串字符，行数=高，每行字符数=宽）
 *     gggg
 *     g..g
 *     gggg
 *
 * 输出（网格）
 *     { w: 4, h: 3, rows: ['gggg','g..g','gggg'] }
 *
 * 取某个格子（x 是列，y 是行，都从 0 开始）
 *     textToGrid.at(grid, 1, 1)   → '.'
 *     textToGrid.at(grid, 9, 9)   → ''     越界返回空字符串
 *
 * 拿到字符之后怎么解释，由用的人决定：
 *     x → 树   y → 石头      （这个项目）
 *     a → 水   b → 陆地      （另一个项目）
 * ==============================================*/

/* ==================== 约定 ====================
 * 行数 = 高，每行字符数 = 宽，第一行是第一排
 * 首尾的空行会被去掉，行内空格算内容（不会被删）
 * 行长度不一致时，宽取最长的那行（不补字符，由用的人决定怎么对齐）
 * 不认注释：# 和其它字符一样，原样保留（它可能就是墙）
 * ==============================================*/

// 把字符图文本读成网格
// text - 字符图文本，字符串，每行一串字符
// 返回 { w: 宽, h: 高, rows: 每行一个字符串 }
//      输入 'gggg\ng..g'
//      输出 { w: 4, h: 2, rows: ['gggg', 'g..g'] }
function parse(text) {
  var lines = String(text === undefined || text === null ? '' : text).split(/\r?\n/);

  // 去掉首尾的空行，中间的空行保留（它是一排空格）
  var start = 0;
  var end = lines.length - 1;

  while (start <= end && !lines[start].trim()) start++;
  while (end >= start && !lines[end].trim()) end--;

  var rows = lines.slice(start, end + 1);
  var w = 0;

  // 宽取最长的一行
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].length > w) w = rows[i].length;
  }

  return { w: w, h: rows.length, rows: rows };
}

// 取网格里的一个字符
// grid - parse 的结果
// x    - 列号，从 0 开始
// y    - 行号，从 0 开始
// 返回 该位置的字符；越界返回空字符串
function at(grid, x, y) {
  if (!grid || y < 0 || y >= grid.rows.length) return '';

  var row = grid.rows[y];
  if (x < 0 || x >= row.length) return '';

  return row.charAt(x);
}

// 逐格回调，省得自己写两层循环
// grid - parse 的结果
// fn   - function (字符, 列号, 行号){}，按从左到右、从上到下调用
function each(grid, fn) {
  if (!grid) return;

  for (var y = 0; y < grid.rows.length; y++) {
    var row = grid.rows[y];

    for (var x = 0; x < row.length; x++) {
      fn(row.charAt(x), x, y);
    }
  }
}

module.exports = {
  parse: parse,
  at: at,
  each: each,
};
