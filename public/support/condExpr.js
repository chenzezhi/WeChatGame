'use strict';

/* ==================== 功能 ====================
 * 条件表达式 —— 一行小算式算出值（数字 / 字符串 / 真或假），判断"成不成立"用它。
 *
 * 怎么用：condExpr.calc('wave.left === 0 && monsters.alive === 0', { wave: { left: 0 }, monsters: { alive: 1 } })
 * 约定：认 数字 / 字符串 / true false null / 变量.字段 / 括号 /
 *       比较 == != === !== < > <= >= / 逻辑 ! && || / 加减乘除；
 *       找不到变量、语法不对 → 报错并带上原式，不猜、不返回 undefined。
 * ==============================================*/

var OPS = ['===', '!==', '==', '!=', '<=', '>=', '&&', '||', '<', '>', '!', '+', '-', '*', '/', '(', ')'];

// 拆记号：数字、字符串、变量（可带点）、运算符、括号
function tokens(text) {
  var out = [];
  var i = 0;

  while (i < text.length) {
    var c = text.charAt(i);

    if (c === ' ' || c === '\t') { i++; continue; }

    if (c === '"' || c === "'") {
      var q = c;
      var s = '';
      i++;

      while (i < text.length && text.charAt(i) !== q) s += text.charAt(i++);
      if (i >= text.length) throw new Error('[cond] unclosed string in ' + text);

      i++;
      out.push({ k: 'str', v: s });
      continue;
    }

    if ((c >= '0' && c <= '9') || (c === '.' && /[0-9]/.test(text.charAt(i + 1) || ''))) {
      var num = '';
      while (i < text.length && /[0-9.]/.test(text.charAt(i))) num += text.charAt(i++);

      var n = Number(num);
      if (isNaN(n)) throw new Error('[cond] bad number: ' + num + ' in ' + text);

      out.push({ k: 'num', v: n });
      continue;
    }

    if (/[A-Za-z_$]/.test(c)) {
      var name = '';
      while (i < text.length && /[A-Za-z0-9_$.]/.test(text.charAt(i))) name += text.charAt(i++);

      out.push({ k: 'name', v: name });
      continue;
    }

    var op = null;
    for (var o = 0; o < OPS.length; o++) {
      if (text.substr(i, OPS[o].length) === OPS[o]) { op = OPS[o]; break; }
    }

    if (!op) throw new Error('[cond] bad char: ' + c + ' in ' + text);

    out.push({ k: 'op', v: op });
    i += op.length;
  }

  return out;
}

// 取变量：'wave.left' → scope.wave.left
function lookup(name, scope) {
  if (name === 'true') return true;
  if (name === 'false') return false;
  if (name === 'null') return null;

  var parts = name.split('.');
  var cur = scope;

  for (var i = 0; i < parts.length; i++) {
    if (cur === undefined || cur === null || !(parts[i] in Object(cur))) {
      throw new Error('[cond] no such name: ' + name);
    }

    cur = cur[parts[i]];
  }

  return cur;
}

// 算一个条件
// text  - 条件文本；scope - 变量表（可以嵌套，用点取）
// 返回 算出来的值（判断成不成立用 !!值）
function calc(text, scope) {
  var src = String(text);
  var ts = tokens(src);
  var at = 0;

  function peek() { return ts[at]; }

  function eatOp(v) {
    if (peek() && peek().k === 'op' && peek().v === v) { at++; return true; }
    return false;
  }

  function numOf(v) {
    var n = typeof v === 'number' ? v : Number(v);
    if (isNaN(n)) throw new Error('[cond] not a number: ' + v + ' in ' + src);
    return n;
  }

  // 括号 / 数字 / 字符串 / 变量
  function primary() {
    var t = peek();
    if (!t) throw new Error('[cond] unexpected end in ' + src);

    if (t.k === 'op' && t.v === '(') {
      at++;
      var v = orExpr();
      if (!eatOp(')')) throw new Error('[cond] missing ) in ' + src);
      return v;
    }

    if (t.k === 'num' || t.k === 'str') { at++; return t.v; }
    if (t.k === 'name') { at++; return lookup(t.v, scope); }

    throw new Error('[cond] bad token: ' + t.v + ' in ' + src);
  }

  // ! - +
  function unary() {
    if (eatOp('!')) return !unary();
    if (eatOp('-')) return -numOf(unary());
    if (eatOp('+')) return numOf(unary());
    return primary();
  }

  // * /
  function mulExpr() {
    var v = unary();

    while (peek() && peek().k === 'op' && (peek().v === '*' || peek().v === '/')) {
      var op = peek().v;
      at++;

      var r = numOf(unary());
      v = op === '*' ? numOf(v) * r : numOf(v) / r;
    }

    return v;
  }

  // + -
  function addExpr() {
    var v = mulExpr();

    while (peek() && peek().k === 'op' && (peek().v === '+' || peek().v === '-')) {
      var op = peek().v;
      at++;

      var r = numOf(mulExpr());
      v = op === '+' ? numOf(v) + r : numOf(v) - r;
    }

    return v;
  }

  // < > <= >=
  function relExpr() {
    var v = addExpr();

    while (peek() && peek().k === 'op' && ['<', '>', '<=', '>='].indexOf(peek().v) >= 0) {
      var op = peek().v;
      at++;

      var r = addExpr();
      if (op === '<') v = v < r;
      else if (op === '>') v = v > r;
      else if (op === '<=') v = v <= r;
      else v = v >= r;
    }

    return v;
  }

  // == != === !==
  function eqExpr() {
    var v = relExpr();

    while (peek() && peek().k === 'op' && ['==', '!=', '===', '!=='].indexOf(peek().v) >= 0) {
      var op = peek().v;
      at++;

      var r = relExpr();
      if (op === '==') v = v == r;
      else if (op === '!=') v = v != r;
      else if (op === '===') v = v === r;
      else v = v !== r;
    }

    return v;
  }

  // &&（两边都要算完：不能短路，否则解析位置不动）
  function andExpr() {
    var v = eqExpr();

    while (eatOp('&&')) {
      var r = eqExpr();
      v = !!v && !!r;
    }

    return v;
  }

  // ||（同上：先算右边再合）
  function orExpr() {
    var v = andExpr();

    while (eatOp('||')) {
      var r = andExpr();
      v = !!v || !!r;
    }

    return v;
  }

  var result = orExpr();
  if (at !== ts.length) throw new Error('[cond] trailing token in ' + src);

  return result;
}

module.exports = {
  calc: calc,
};
