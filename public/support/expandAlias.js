'use strict';

/* ==================== 功能 ====================
 * 行数组 + 别名表 → 行数组（别名已展开）
 *
 * 把每个格子的短名换成全值，比如 t1 换成 mapTree1。
 * 只做替换，不判断别名是否存在；没命中就原样保留，报错交给校验器。
 * ==============================================*/

/* ==================== 用法 ====================
 * var expandAlias = require('./expandAlias.js');
 *
 * 输入一（行数组，来自 textToRows）
 *     [ ['名字','素材'],
 *       ['弓箭','t1'],
 *       ['旋刃','t2'] ]
 *
 * 输入二（别名表，名字 → 全值）
 *     { t1: 'mapTree1', t2: 'propSpin' }
 *
 * 输出（同一个数组，已被替换）
 *     [ ['名字','素材'],
 *       ['弓箭','mapTree1'],
 *       ['旋刃','propSpin'] ]
 *
 * 没有命中的值原样保留：
 *     别名表里没有 't3' 时，'t3' 仍然是 't3'
 * ==============================================*/

// 展开二维数组里的别名
// rows  - 二维数组，第 0 行是表头
// alias - 别名表，形如 { t1: 'mapTree1' }；传 null 则原样返回
// 返回 原地修改后的同一个数组（不产生新数组，省内存）
function expandAlias(rows, alias) {
  if (!alias || !rows) return rows;

  // 从第 1 行开始，表头不动
  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];

    for (var j = 0; j < row.length; j++) {
      var v = row[j];

      // 完全相等才替换，不做包含匹配
      if (Object.prototype.hasOwnProperty.call(alias, v)) {
        row[j] = alias[v];
      }
    }
  }

  return rows;
}

module.exports = expandAlias;
