'use strict';

/* ==================== 功能 ====================
 * 公共字段展开 —— 把"公共 + 差异"的数据展平成每一行都完整的数组。
 *
 * 怎么用：var expandCommon = require('./expandCommon.js'); expandCommon.expand(file)
 * 约定：文件可以是数组，也可以是单组 { common, rows }；数组里的元素也可以是组。
 *       公共字段写一次；行里同名的键覆盖公共字段。
 *       不认识的东西直接报错（不猜）。
 * ==============================================*/

// 有没有自己的键
function own(obj, k) {
  return Object.prototype.hasOwnProperty.call(obj, k);
}

// 一组 { common, rows } → 完整的行
// group - { common?, rows }
function expandGroup(group) {
  if (!group || typeof group !== 'object' || !group.rows || !group.rows.length) {
    throw new Error('[expand] bad group: rows missing');
  }

  var common = group.common || {};
  var out = [];

  for (var i = 0; i < group.rows.length; i++) {
    var src = group.rows[i];
    var row = {};
    var k;

    for (k in common) {
      if (own(common, k)) row[k] = common[k];
    }

    for (k in src) {
      if (own(src, k)) row[k] = src[k];
    }

    out.push(row);
  }

  return out;
}

// 展开一个数据文件
// file - 数组（普通行或组混着放），或单组 { common, rows }
// 返回 完整行数组
function expand(file) {
  var list = Array.isArray(file) ? file : [file];
  var out = [];

  for (var i = 0; i < list.length; i++) {
    var item = list[i];

    if (!item || typeof item !== 'object') throw new Error('[expand] bad item: ' + i);

    if (own(item, 'rows')) {
      var part = expandGroup(item);
      for (var k = 0; k < part.length; k++) out.push(part[k]);
    } else {
      out.push(item);
    }
  }

  return out;
}

module.exports = {
  expand: expand,
};
