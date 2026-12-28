'use strict';

/* ==================== 功能 ====================
 * 公共字段展开 —— 把"公共 + 差异"的数据展平成每一行都完整的数组。
 *
 * 怎么用：var expandCommon = require('./expandCommon.js'); expandCommon.expand(file)
 * 约定：文件有两种形状
 *         [ … ]                             数组：普通行，或"组"混着放
 *         { common, shared?, groups?, rows? }
 *             common  全局公共（所有行都吃）
 *             shared  作用域公共：[{ match: 'base*' 或 ['base*','card*'], common: { … } }]
 *                     只有名字匹配的行才吃（match 里 * 是通配）
 *             groups  多组；单组就直接写 rows
 *       合并顺序：全局 → shared（按写的先后）→ 组 → 行，后者覆盖前者。
 *       展开之后依次交给：编号（numberNames）、引用求值（resolveRefs）。
 * ==============================================*/

var numberNames = require('./numberNames.js');
var resolveRefs = require('./resolveRefs.js');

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

// 名字 → 正则：* 当通配
function pattern(name) {
  var p = String(name).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp('^' + p + '$');
}

// 这个名字吃到了哪些 shared 块（按写的顺序）
// name   - 行名字
// shared - [{ match, common }]
// 返回 合并好的一个对象（没有就是 {}）
function sharedOf(name, shared) {
  var out = {};

  if (!shared || !shared.length) return out;

  for (var i = 0; i < shared.length; i++) {
    var block = shared[i];
    var list = Array.isArray(block.match) ? block.match : [block.match];
    var hit = false;

    for (var k = 0; k < list.length; k++) {
      if (pattern(list[k]).test(String(name))) { hit = true; break; }
    }

    if (hit) out = merge([out, block.common]);
  }

  return out;
}

// 一组 { common, rows } → 完整的行
// group  - { common?, rows }
// top    - 全局 common
// shared - 作用域公共表
function expandGroup(group, top, shared) {
  if (!group || typeof group !== 'object' || !group.rows || !group.rows.length) {
    throw new Error('[expand] bad group: rows missing');
  }

  var out = [];

  for (var i = 0; i < group.rows.length; i++) {
    // 先合一遍拿到名字，再按名字取 shared 块，最后按顺序正式合
    var peek = merge([top, group.common, group.rows[i]]);

    out.push(merge([top, sharedOf(peek.name, shared), group.common, group.rows[i]]));
  }

  // 组内编号：* 换成这一组的行号（1 开始）
  return numberNames.fill(out);
}

// 展开一个数据文件
// file - 数组 / { common, shared?, rows } / { common, shared?, groups: [ … ] }
// 返回 完整行数组
function expand(file) {
  var groups = [];
  var top = null;
  var shared = null;
  var i;

  if (file && !Array.isArray(file) && (own(file, 'groups') || own(file, 'rows'))) {
    top = file.common || null;
    shared = file.shared || null;

    if (own(file, 'groups')) {
      if (!file.groups.length) throw new Error('[expand] groups is empty');

      for (i = 0; i < file.groups.length; i++) {
        groups.push(expandGroup(file.groups[i], top, shared));
      }
    } else {
      groups.push(expandGroup(file, top, shared));
    }
  } else {
    // 形状：数组（普通行或组混着放）
    var list = Array.isArray(file) ? file : [file];
    var plain = [];

    for (i = 0; i < list.length; i++) {
      var item = list[i];

      if (!item || typeof item !== 'object') throw new Error('[expand] bad item: ' + i);

      if (own(item, 'rows')) groups.push(expandGroup(item));
      else plain.push(item);
    }

    if (plain.length) groups.push(numberNames.fill(plain));
  }

  // 引用求值（n / self / prev / slot）
  resolveRefs.run(groups);

  var out = [];

  for (i = 0; i < groups.length; i++) {
    for (var k = 0; k < groups[i].length; k++) out.push(groups[i][k]);
  }

  return out;
}

module.exports = {
  expand: expand,
};
