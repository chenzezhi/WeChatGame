'use strict';

/* ==================== 功能 ====================
 * 公共字段展开 —— 把"公共 + 差异"的数据展平成每一行都完整的数组。
 *
 * 怎么用：var expandCommon = require('./expandCommon.js'); expandCommon.expand(file)
 * 约定：文件有三种形状
 *         [ … ]                        数组：普通行，或"组"混着放
 *         { common, rows }             单组
 *         { common, groups: [ … ] }    全局 + 多组：全局 common 归所有组
 *       合并顺序：全局 → 组 → 行（后面的键覆盖前面的）。
 *       不认识的东西直接报错（不猜）。
 * ==============================================*/

// 有没有自己的键
function own(obj, k) {
  return Object.prototype.hasOwnProperty.call(obj, k);
}

// 把几层对象按顺序盖到一起
// layers - 数组，元素是对象或 undefined
function merge(layers) {
  var row = {};

  for (var i = 0; i < layers.length; i++) {
    var layer = layers[i];
    if (!layer) continue;

    for (var k in layer) {
      if (own(layer, k)) row[k] = layer[k];
    }
  }

  return row;
}

// 一组 { common, rows } → 完整的行
// group - { common?, rows }
// top   - 全局 common（可为 undefined）
function expandGroup(group, top) {
  if (!group || typeof group !== 'object' || !group.rows || !group.rows.length) {
    throw new Error('[expand] bad group: rows missing');
  }

  var out = [];

  for (var i = 0; i < group.rows.length; i++) {
    out.push(merge([top, group.common, group.rows[i]]));
  }

  return out;
}

// 展开一个数据文件
// file - 数组 / 单组 { common, rows } / { common, groups: [ … ] }
// 返回 完整行数组
function expand(file) {
  var out = [];

  // 形状：全局 + 多组
  if (file && !Array.isArray(file) && own(file, 'groups')) {
    if (!file.groups.length) throw new Error('[expand] groups is empty');

    for (var g = 0; g < file.groups.length; g++) {
      var part = expandGroup(file.groups[g], file.common);

      for (var n = 0; n < part.length; n++) out.push(part[n]);
    }

    return out;
  }

  // 形状：数组（普通行或组）或单组
  var list = Array.isArray(file) ? file : [file];

  for (var i = 0; i < list.length; i++) {
    var item = list[i];

    if (!item || typeof item !== 'object') throw new Error('[expand] bad item: ' + i);

    if (own(item, 'rows')) {
      var rows = expandGroup(item);
      for (var k = 0; k < rows.length; k++) out.push(rows[k]);
    } else {
      out.push(item);
    }
  }

  return out;
}

module.exports = {
  expand: expand,
};
