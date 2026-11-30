'use strict';

/* ==================== 功能 ====================
 * 第 1 步 开启屏幕日志 —— 让日志显示在屏幕上。
 *
 * 默认没有屏幕日志，只有控制台。这一步把控制台的输出截一份存起来，
 * 之后由绘制模块画到画布上。默认不生成此文件，需要调试才生成。
 * ==============================================*/

// 缓冲上限：超过就丢最早的一条，防止长时间运行后内存一直涨
var MAX = 100;

// 缓冲区：将来要显示在屏幕上的那些行，最新的在最后
// 元素结构：{ text: 显示的文字, isError: 是否按错误级显示 }
var lines = [];

// 原始的 console 函数：截获之后仍要原样调用它们
var raw = {};

// 把一条日志放进缓冲区
// text    - 要显示的文字
// isError - true 表示错误级，屏幕上会用红色
function push(text, isError) {
  lines.push({ text: String(text), isError: !!isError });
  if (lines.length > MAX) lines.shift();
}

// 截获控制台输出：原样转发给控制台，同时留一份进缓冲区
// 装两次也只有一层包装，不会重复记录
function install() {
  if (raw.log) return;

  ['log', 'warn', 'error'].forEach(function (name) {
    raw[name] = console[name];

    console[name] = function () {
      raw[name].apply(console, arguments);
      push(Array.prototype.join.call(arguments, ' '), name === 'error');
    };
  });
}

install();

module.exports = { push: push, lines: lines };
