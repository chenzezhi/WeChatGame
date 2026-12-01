'use strict';

/* ==================== 功能 ====================
 * 行展开 —— 名称列有几个值，这一行就展开成几行。
 *
 * 只做行数变换，不认识任何字段的含义。
 * 展开之后的行，和手写多行完全一样，下游看不出区别。
 * ==============================================*/

/* ==================== 用法 ====================
 * var expandRows = require('./expandRows.js');
 *
 * 输入（名称 3 个，x 也是 3 个，其他 1 个）
 *     # 名称              x
 *     slot1,slot2,slot3   0.2,0.5,0.8
 *
 * 输出
 *     # 名称    x
 *     slot1    0.2
 *     slot2    0.5
 *     slot3    0.8
 * ==============================================*/

/* ==================== 约定 ====================
 * 只有"名称"列决定展开几行，别的列不参与决定
 * 其他列：1 个值 → 复制；正好 N 个 → 一一对应；其它个数 → 整行报错跳过
 * 没有名称列的表原样返回，不展开
 * 逗号是唯一的分隔符，格内不再有第二个分隔符
 * ==============================================*/

var NAME_COL = '名称';

// 把一行里的某列拆成值数组
function split(v) {
  return String(v === undefined || v === null ? '' : v).split(',');
}

// 展开二维数组
// rows - 二维数组，第 0 行是表头
// 返回 展开后的二维数组，表头不变
function expand(rows) {
  if (!rows || rows.length < 2) return rows;

  var header = rows[0] || [];
  var iName = header.indexOf(NAME_COL);

  // 没有名称列：没法判断展开几个，原样返回
  if (iName < 0) return rows;

  var out = [header];

  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r || !r[iName]) continue;

    var names = split(r[iName]);
    var n = names.length;

    // 只有一个名称：不用展开
    if (n === 1) {
      out.push(r);
      continue;
    }

    // 每列都要么 1 个值（复制），要么 N 个值（对应）
    var cols = [];
    var bad = -1;

    for (var c = 0; c < header.length; c++) {
      var vals = split(r[c]);

      if (vals.length === n) {
        cols[c] = vals;
      } else if (vals.length === 1) {
        cols[c] = new Array(n);
        for (var k = 0; k < n; k++) cols[c][k] = vals[0];
      } else {
        bad = c;
        break;
      }
    }

    if (bad >= 0) {
      console.error('[expand] 第 ' + i + ' 行「' + header[bad] +
        '」有 ' + split(r[bad]).length + ' 个值，名称有 ' + n + ' 个，对不上，整行跳过');
      continue;
    }

    // 按列拼出 N 行
    for (var row = 0; row < n; row++) {
      var line = [];
      for (var c2 = 0; c2 < header.length; c2++) line.push(cols[c2][row]);
      out.push(line);
    }
  }

  return out;
}

module.exports = {
  expand: expand,
};
