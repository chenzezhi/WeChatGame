'use strict';

/* ==================== 功能 ====================
 * 行数组 + 别名表 → 行数组（别名已替换成长值）
 *
 * 拿别名表去对照每个格子：整格完全相等就换掉，别的什么都不做。
 * 不认识内容、不判断对错、不做包含匹配。
 * ==============================================*/

/* ==================== 用法 ====================
 * var expandAlias = require('./expandAlias.js');
 *
 * 输入一（行数组，来自 textToRows）
 *     [ ['名称','图'],
 *       ['女','小'] ]
 *
 * 输入二（别名表，名字 → 真实值）
 *     { 女: '小女孩', 小: '小女孩.png' }
 *
 * 输出（同一个数组，已被替换）
 *     [ ['名称','图'],
 *       ['小女孩','小女孩.png'] ]
 *
 * 值里可以带逗号，替换后自然变成多值，交给行展开去拆
 *     别名表 { 卡槽: '卡槽1,卡槽2,卡槽3' }
 *     '卡槽' → '卡槽1,卡槽2,卡槽3'
 * ==============================================*/

/* ==================== 约定 ====================
 * 只替换整格：整格完全相等才算命中，不做包含匹配
 * 没命中原样保留，不报错（很多值本来就不是别名）
 * 两边空格去掉再比
 * 替换后再看一遍，直到不再变化；最多 5 轮，防止 a=b、b=a 互相指
 * 表头不动，从第 1 行开始
 * ==============================================*/

var MAX_ROUND = 5;

// 展开二维数组里的别名
// rows  - 二维数组，第 0 行是表头
// alias - 别名表，形如 { 女: '小女孩' }；传 null 则原样返回
// 返回 原地修改后的同一个数组
function expandAlias(rows, alias) {
  if (!alias || !rows) return rows;

  for (var round = 0; round < MAX_ROUND; round++) {
    var changed = false;

    // 从第 1 行开始，表头不动
    for (var i = 1; i < rows.length; i++) {
      var row = rows[i];

      for (var j = 0; j < row.length; j++) {
        var v = String(row[j] === undefined ? '' : row[j]).trim();

        // 整格完全相等才替换
        if (!Object.prototype.hasOwnProperty.call(alias, v)) continue;

        var next = String(alias[v]);

        // 值和自己一样就没得换了，别再转圈
        if (next === row[j]) continue;

        row[j] = next;
        changed = true;
      }
    }

    // 这一轮没有替换，说明展开完了
    if (!changed) break;
  }

  return rows;
}

module.exports = expandAlias;
