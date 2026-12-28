'use strict';

/* ==================== 功能 ====================
 * 比例 → 像素 —— 数据里的相对值，换成当前屏幕上的绝对像素。
 *
 * 怎么用：var ratioToPx = require('./ratioToPx.js');
 *         ratioToPx.px(0.25)            → 0.25 × 屏宽
 *         ratioToPx.px('0.25h')         → 0.25 × 屏高
 *         ratioToPx.px(0.5, 'y')        → 0.5 × 屏高（没写后缀时用哪个轴）
 * 约定：末尾写 h = 相对屏高，写 w = 相对屏宽；都不写就用调用方给的默认轴。
 *       所有换算只在这一处（内部调 screen.px），别的工具不许自己乘屏宽屏高。
 * ==============================================*/

var screen = require('../boot/2/setCoordinateBase.js');

// 解析一个比例
// v - 数字，或带后缀的字符串 '0.25h' / '0.25w'
// 返回 { value: 数字, axis: 'h' | 'w' | '' }
function parse(v) {
  if (typeof v === 'number') return { value: v, axis: '' };

  var s = String(v).trim();
  var last = s.charAt(s.length - 1);
  var axis = '';

  if (last === 'h' || last === 'w') {
    axis = last;
    s = s.slice(0, -1);
  }

  var value = Number(s);
  if (!s || isNaN(value)) throw new Error('[ratio] not a ratio: ' + v);

  return { value: value, axis: axis };
}

// 比例 → 像素
// v   - 比例，可带后缀 h / w
// def - 没写后缀时用哪个轴：'x' 或 'y'（位置字段给各自轴的，尺寸默认 'x' = 宽）
function px(v, def) {
  var p = parse(v);
  var axis = p.axis ? (p.axis === 'h' ? 'y' : 'x') : (def === 'y' ? 'y' : 'x');

  return screen.px(p.value, axis);
}

module.exports = {
  parse: parse,
  px: px,
};
