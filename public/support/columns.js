'use strict';

/* ==================== 功能 ====================
 * 列式表 —— "上面公共、下面一列一列"的写法 → 对象数组。
 *
 * 输入的键值顺序就是阅读顺序，输出是 N 个对象：
 *   值只有 1 个 → 广播给全部
 *   值有 N 个   → 一一对应
 *   别的个数    → 报错（不猜）
 * ==============================================*/

/* ==================== 用法 ====================
 * var columns = require('./columns.js');
 *
 * columns.build(parse.parse(text))     → { 对象: [...], 问题: [...] }
 *
 * 默认：公共块叫 公共，占位是 -，编号符是 *，值分隔从语法里取（默认 ,）
 * ==============================================*/

/* ==================== 约定 ====================
 * 公共块里的键，所有对象共用（值写了多个就按位置取）
 * 名字 里带 编号符：卡槽* → 卡槽1…卡槽N（N = 对象个数）
 * 值等于 占位符：这个对象**不带**这个键（不是把 '-' 当值）
 * 一个键的值个数不合法 → 记一条问题，这一键跳过（其余照常）
 * ==============================================*/

var DEFAULTS = {
  公共: '公共',
  占位: '-',
  编号: '*',
  分隔: ',',
};

// 把一项的原始值串拆成值数组
function splitValues(raw, sep) {
  var out = [];
  var parts = String(raw === undefined || raw === null ? '' : raw).split(sep);
  var i;

  for (i = 0; i < parts.length; i++) out.push(parts[i].trim());

  return out;
}

// 一项 → 对象数组；index 超出就广播第一个
function valueAt(values, index) {
  if (!values.length) return '';
  if (values.length === 1) return values[0];
  return values[index] === undefined ? '' : values[index];
}

// 主函数
// parsed - parse.parse 的返回（{ 语法, 行 }），也可以直接是行数组
// opts   - 覆盖默认（公共 / 占位 / 编号 / 分隔）
// 返回 { 对象, 问题 }
function build(parsed, opts) {
  var o = {};
  var k;

  for (k in DEFAULTS) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULTS, k)) continue;
    o[k] = (opts && opts[k] !== undefined && opts[k] !== '') ? opts[k] : DEFAULTS[k];
  }

  if (parsed && parsed.语法 && parsed.语法.值 && !(opts && opts.分隔)) {
    o.分隔 = parsed.语法.值;
  }

  var rows = (parsed && parsed.行) ? parsed.行 : (parsed || []);
  var common = [];
  var groups = [];      // [{ 键, 值: [..] }]
  var problems = [];
  var i;

  // 1 分拣：公共块 vs 普通块
  for (i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r || !r.键) continue;

    var vals = splitValues(r.值, o.分隔);

    if (String(r.块) === o.公共) {
      common.push({ 键: r.键, 值: vals });
    } else {
      groups.push({ 键: r.键, 值: vals, 块: r.块 });
    }
  }

  // 2 对象个数 = 普通块里值最多的那一行
  var count = 0;

  for (i = 0; i < groups.length; i++) {
    if (groups[i].值.length > count) count = groups[i].值.length;
  }

  // 公共块里的"名字"也算一种个数来源
  for (i = 0; i < common.length; i++) {
    if (common[i].键 === '名字' && common[i].值.length > count) count = common[i].值.length;
  }

  if (!count) return { 对象: [], 问题: problems };

  // 3 逐个对象拼出来
  var out = [];
  var n;
  var j;

  for (n = 0; n < count; n++) out.push({});

  // 3.1 公共部分先打底
  for (i = 0; i < common.length; i++) {
    var c = common[i];
    var cv = c.值;

    if (cv.length !== 1 && cv.length !== count) {
      problems.push('公共键「' + c.键 + '」有 ' + cv.length + ' 个值，对不上对象数 ' + count);
      continue;
    }

    for (j = 0; j < count; j++) {
      var one = valueAt(cv, j);
      if (one === o.占位) continue;      // 占位 = 不要这个键
      out[j][c.键] = one;
    }
  }

  // 3.2 各自的值
  for (i = 0; i < groups.length; i++) {
    var g = groups[i];
    var gv = g.值;

    if (gv.length !== 1 && gv.length !== count) {
      problems.push('键「' + g.键 + '」有 ' + gv.length + ' 个值，对不上对象数 ' + count);
      continue;
    }

    for (j = 0; j < count; j++) {
      var v = valueAt(gv, j);
      if (v === o.占位) continue;
      out[j][g.键] = v;
    }
  }

  // 3.3 名字带编号符：卡槽* → 卡槽1…卡槽N
  for (j = 0; j < count; j++) {
    var name = out[j]['名字'];

    if (typeof name === 'string' && name.charAt(name.length - 1) === o.编号) {
      out[j]['名字'] = name.slice(0, -1) + (j + 1);
    }
  }

  return { 对象: out, 问题: problems };
}

// 一步到位：文本 → 对象数组
function buildText(text, grammar, opts) {
  var parser = require('./parse.js');   // 别叫 parse：parser.parse() 会让检查器误报
  return build(parser.parse(text, grammar), opts);
}

module.exports = {
  DEFAULTS: DEFAULTS,
  build: build,
  buildText: buildText,
};
