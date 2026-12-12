'use strict';

/* ==================== 功能 ====================
 * 解析 —— 一段文本 → 一行行 "块 + 键 + 值"。
 *
 * 只切分，不理解内容：不认识键名、不拆多值、不判类型。
 * 切法来自语法；语法有默认值，调用时可以只覆盖想改的那几项。
 * ==============================================*/

/* ==================== 用法 ====================
 * var parse = require('./parse.js');
 *
 * parse(text)                                        → 全用默认语法
 * parse(text, { keyValue: '=' })                      → 只把键值分隔改成等号
 * parse(text, { commentLine: '//', blockMark: '#' })  → 一次改两项
 *
 * 返回 { grammar, rows }
 *     grammar  最终生效的语法（默认值 + 你覆盖的部分）
 *     rows     [{ block, key, value }, …]     顺序同文件
 * ==============================================*/

/* ==================== 约定 ====================
 * commentLine      行首是它：整行丢掉
 * blockMark        行首是它：只改当前块名，自己不产生行
 * keyValue         第一处出现的位置切开：前面是键，后面是值
 * valueSeparator   值分隔符；这一层不拆，只交给下一层用
 * continuation     行首是它：并到上一行的值后面（前面没有行就丢掉）
 * quoteChar        值两端是它就去掉一层
 * 没有块标记之前的行，block 是空串
 * 没有键值分隔的行丢掉
 * ==============================================*/

// 默认语法：调用时给的 options 会逐项覆盖这里
var DEFAULT_GRAMMAR = {
  commentLine: '#',          // 默认注释符
  blockMark: '@',            // 默认块标记
  keyValue: ':',             // 默认键值分隔
  valueSeparator: ',',       // 默认值分隔
  continuation: '-',         // 默认续行标记
  quoteChar: '"',            // 默认引号
};

// 取一项：options 里有就用它，否则用默认
// options      - 调用方传进来的覆盖项，可为空
// name         - 语法项名字
// defaultValue - 默认值
function pickOption(options, name, defaultValue) {
  // 传了、不是 null、不是空串 → 用它
  if (options && options[name] !== undefined && options[name] !== null && options[name] !== '') {
    return options[name];
  }

  // 没传 → 用默认
  return defaultValue;
}

// 把默认语法和覆盖项合成一份完整语法
// options - 覆盖项，可省略
// 返回 六项齐全的语法对象
function resolveGrammar(options) {
  var grammar = {};

  // 六项逐个合并：每一项都是"给谁的用谁的，没给用默认"
  grammar.commentLine = pickOption(options, 'commentLine', DEFAULT_GRAMMAR.commentLine);
  grammar.blockMark = pickOption(options, 'blockMark', DEFAULT_GRAMMAR.blockMark);
  grammar.keyValue = pickOption(options, 'keyValue', DEFAULT_GRAMMAR.keyValue);
  grammar.valueSeparator = pickOption(options, 'valueSeparator', DEFAULT_GRAMMAR.valueSeparator);
  grammar.continuation = pickOption(options, 'continuation', DEFAULT_GRAMMAR.continuation);
  grammar.quoteChar = pickOption(options, 'quoteChar', DEFAULT_GRAMMAR.quoteChar);

  return grammar;
}

// 去掉值两端的一层引号
// rawValue  - 原始值
// quoteChar - 引号字符
// 返回 去完引号、两端去空白的值
function stripQuotes(rawValue, quoteChar) {
  // 先去掉两端空白：空白不算内容
  var value = String(rawValue).trim();

  // 没配引号，或者长度不到 2（不可能有引号对），原样返回
  if (!quoteChar || value.length < 2) return value;

  // 看首尾两个字符是不是同一个引号
  var firstChar = value.charAt(0);
  var lastChar = value.charAt(value.length - 1);

  // 是引号对 → 去掉最外面一层；只去一层，""x"" 会剩下 ""x""
  if (firstChar === quoteChar && lastChar === quoteChar) {
    return value.slice(1, -1);
  }

  // 不是引号对 → 原样返回
  return value;
}

// 解析文本 → { grammar, rows }
// text    - 全文，字符串
// options - 语法覆盖项，可省略
function parse(text, options) {
  // 1 先把语法定下来：默认 + 覆盖
  var grammar = resolveGrammar(options);

  // 2 按行切开（兼容 \r\n 和 \n）；null / undefined 当空文本
  var allLines = String(text === undefined || text === null ? '' : text).split(/\r?\n/);

  // 3 当前块名：遇到块标记就换，从空串开始
  var currentBlock = '';

  // 4 结果行
  var rows = [];

  var lineIndex;

  // 5 一行一行过
  for (lineIndex = 0; lineIndex < allLines.length; lineIndex++) {
    // 去掉两端空白：缩进对齐用的空白不算内容
    var trimmedLine = allLines[lineIndex].trim();

    // 5.1 空行：丢掉
    if (!trimmedLine) continue;

    // 5.2 注释行：丢掉
    if (trimmedLine.charAt(0) === grammar.commentLine) continue;

    // 5.3 块标记：只换当前块名，自己不出现在结果里
    if (trimmedLine.charAt(0) === grammar.blockMark) {
      currentBlock = trimmedLine.slice(1).trim();
      continue;
    }

    // 5.4 续行：并到上一行的值后面
    if (trimmedLine.charAt(0) === grammar.continuation) {
      // 前面还没有任何行 → 这个续行没有归属，丢掉
      if (!rows.length) continue;

      // 取上一行，用值分隔符接上这一段
      var previousRow = rows[rows.length - 1];
      previousRow.value += grammar.valueSeparator + trimmedLine.slice(1).trim();
      continue;
    }

    // 5.5 键值行：只认第一处分隔符（值里可以再出现分隔符）
    var separatorPosition = trimmedLine.indexOf(grammar.keyValue);

    // 没有分隔符 → 不是键值行，丢掉
    if (separatorPosition < 0) continue;

    // 冒号前是键，冒号后是值
    var rawKey = trimmedLine.slice(0, separatorPosition).trim();
    var rawValue = trimmedLine.slice(separatorPosition + grammar.keyValue.length);

    // 5.6 收下这一行；值去引号；块名记当前的
    rows.push({
      block: currentBlock,
      key: rawKey,
      value: stripQuotes(rawValue, grammar.quoteChar),
    });
  }

  // 6 交出结果：实际生效的语法 + 所有行
  return { grammar: grammar, rows: rows };
}

module.exports = {
  DEFAULT_GRAMMAR: DEFAULT_GRAMMAR,
  resolveGrammar: resolveGrammar,
  parse: parse,
};
