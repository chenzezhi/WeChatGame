'use strict';

/* ==================== 功能 ====================
 * 平铺表 → 对象数组 —— 一层"批量定义"的解析器。
 *
 * 一张表可以写成两种样子：
 *   数组        一行一个对象（现在的写法）
 *   对象        上半「公共」写共同属性，下半「平铺」用一个对象铺开 N 个
 *
 * 为什么要它：三个卡槽只有 横坐标 不同，其余全一样。写三遍是噪音，
 * 而且改一次公共属性要改三处。
 * ==============================================*/

/* ==================== 用法 ====================
 * module.exports = {
 *   公共: { 组:'商店', 类型:'slot', 父:'卡槽栏', 图:'map', 帧:'gridBg1' },
 *   平铺: {
 *     名字:   '卡槽*',                 // 结尾带 * = 自动编号 卡槽1 卡槽2 卡槽3
 *     横坐标: '0.117, 0.4, 0.68',      // 逗号分隔，第 i 个值属于第 i 个对象
 *     宽:     '0.30, 0.30, 0.30',
 *     文字:   '-, -, -',               // "-" 占位 = 这个对象不要这个属性
 *   },
 * };
 * ==============================================*/

/* ==================== 约定 ====================
 * 对象个数 = 平铺段里 数量 的值；没写就看所有字段里值的最大个数
 * 某个字段只给 1 个值 → 所有对象共用这一个值
 * 某个字段给的值不够 → 缺的那些对象不设这个属性（等于没写）
 * "-" 或空字符串 = 不定义这个属性
 * 值是数组时按数组取（数组元素就是最终值，不再按逗号切）
 * 看起来像数字的字符串会转成数字，省得下游到处 Number()
 * 名字结尾的 * 换成序号，从 1 开始
 * ==============================================*/

// 取一串值：数组原样，字符串按逗号切
function values(v) {
  if (Array.isArray(v)) return v;
  if (v === undefined || v === null) return ['-'];

  var parts = String(v).split(',');
  var out = [];
  var i;

  for (i = 0; i < parts.length; i++) out.push(parts[i].trim());

  return out;
}

// 看起来是数字就转数字
function cast(v) {
  if (typeof v !== 'string') return v;

  var s = v.trim();
  if (!s) return v;

  var n = Number(s);
  return isFinite(n) ? n : v;
}

// 名字结尾的 * → 序号
function nameOf(raw, index) {
  var s = String(raw === undefined || raw === null ? '' : raw);

  if (s.slice(-1) !== '*') return s;
  return s.slice(0, -1) + (index + 1);
}

// 一个表 → 对象数组
// table - 数组（原样返回）或 { 公共, 平铺 }
// 返回 对象数组
function expand(table) {
  var out = [];

  if (!table) return out;
  if (Array.isArray(table)) return table;
  if (typeof table !== 'object') return out;

  var base = table['公共'] || table['共用'] || {};
  var flat = table['平铺'] || table['批量'] || null;

  // 没有平铺段：整张表就是公共属性，算一个对象
  if (!flat) {
    out.push(clone(base));
    return out;
  }

  var keys = [];
  var count = 1;
  var k;
  var i;

  // 数量：值全一样但要多铺几个时用它（比如三个同宽卡槽）
  if (flat['数量'] !== undefined) {
    var n0 = Number(flat['数量']);
    if (n0 > 0) count = Math.floor(n0);
  }

  for (k in flat) {
    if (!Object.prototype.hasOwnProperty.call(flat, k)) continue;
    if (k === '数量') continue;

    keys.push(k);
    count = Math.max(count, values(flat[k]).length);
  }

  for (i = 0; i < count; i++) {
    var obj = clone(base);

    for (k = 0; k < keys.length; k++) {
      var key = keys[k];
      var list = values(flat[key]);
      var v = list.length === 1 ? list[0] : list[i];

      if (v === undefined) continue;
      if (typeof v === 'string' && (v === '-' || v === '')) continue;

      obj[key] = cast(v);
    }

    // 名字自动编号
    if (obj['名字'] !== undefined) obj['名字'] = nameOf(obj['名字'], i);

    out.push(obj);
  }

  return out;
}

function clone(o) {
  var out = {};
  var k;

  if (!o) return out;

  for (k in o) {
    if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k];
  }

  return out;
}

module.exports = {
  expand: expand,
  values: values,
};
