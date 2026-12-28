'use strict';

/* ==================== 功能 ====================
 * 算式 —— 把以 = 开头的字符串当算式算成数字。
 *
 * 怎么用：var n = expr.calc('=prev.x + prev.w + 0.037', { prev: row });
 * 约定：只认 数字 / + - * / / 括号 / 变量.字段（变量从 scope 里取）；
 *       不是 = 开头直接报错（调用方自己判断）；
 *       算不出来报错并带上原算式，不返回 NaN 蒙混。
 * ==============================================*/

// 拆成记号：数字、标识符（可带点）、运算符、括号
// text - 去掉 = 之后的部分
function tokens(text) {
  var out = [];
  var i = 0;

  while (i < text.length) {
    var c = text.charAt(i);

    if (c === ' ') { i++; continue; }

    if ('+-*/()'.indexOf(c) >= 0) {
      out.push({ k: c });
      i++;
      continue;
    }

    if ((c >= '0' && c <= '9') || c === '.') {
      var num = '';

      while (i < text.length && /[0-9.]/.test(text.charAt(i))) num += text.charAt(i++);

      var n = Number(num);
      if (isNaN(n)) throw new Error('[expr] bad number: ' + num);
      out.push({ k: 'num', v: n });
      continue;
    }

    if (/[A-Za-z_]/.test(c)) {
      var name = '';

      while (i < text.length && /[A-Za-z0-9_.]/.test(text.charAt(i))) name += text.charAt(i++);

      out.push({ k: 'name', v: name });
      continue;
    }

    throw new Error('[expr] bad char: ' + c);
  }

  return out;
}

// 取变量：'prev.x' → scope.prev.x
function valueOf(name, scope) {
  var parts = name.split('.');
  var cur = scope[parts[0]];

  if (cur === undefined || cur === null) throw new Error('[expr] no such var: ' + parts[0]);

  for (var i = 1; i < parts.length; i++) {
    if (cur === null || cur === undefined) throw new Error('[expr] no field: ' + name);
    cur = cur[parts[i]];
  }

  if (typeof cur !== 'number') throw new Error('[expr] not a number: ' + name + ' = ' + cur);

  return cur;
}

// 算一个算式
// text  - 以 = 开头的字符串
// scope - 变量表 { prev: row, slot: row }
function calc(text, scope) {
  var s = String(text);
  if (s.charAt(0) !== '=') throw new Error('[expr] not an expression: ' + text);

  var ts = tokens(s.slice(1));
  var at = 0;

  // 接下来该读的一个记号
  function peek() { return ts[at]; }

  // 括号 / 数字 / 变量
  function factor() {
    var t = peek();
    if (!t) throw new Error('[expr] unexpected end: ' + text);

    if (t.k === '-') { at++; return -factor(); }
    if (t.k === '+') { at++; return factor(); }

    if (t.k === '(') {
      at++;
      var v = sum();
      if (!peek() || peek().k !== ')') throw new Error('[expr] missing ): ' + text);
      at++;
      return v;
    }

    if (t.k === 'num') { at++; return t.v; }
    if (t.k === 'name') { at++; return valueOf(t.v, scope); }

    throw new Error('[expr] bad token: ' + t.k + ' in ' + text);
  }

  // 乘除
  function product() {
    var v = factor();

    while (peek() && (peek().k === '*' || peek().k === '/')) {
      var op = peek().k;
      at++;
      var r = factor();

      if (op === '*') v = v * r;
      else {
        if (r === 0) throw new Error('[expr] divide by zero: ' + text);
        v = v / r;
      }
    }

    return v;
  }

  // 加减
  function sum() {
    var v = product();

    while (peek() && (peek().k === '+' || peek().k === '-')) {
      var op = peek().k;
      at++;
      var r = product();

      v = op === '+' ? v + r : v - r;
    }

    return v;
  }

  var result = sum();
  if (at !== ts.length) throw new Error('[expr] trailing token in ' + text);

  return result;
}

module.exports = {
  calc: calc,
};
