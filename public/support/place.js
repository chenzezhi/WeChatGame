'use strict';

/* ==================== 功能 ====================
 * 定位 —— 按屏幕比例把 4 个数值算成像素矩形。
 *
 * 键名不写死：调用方把"槽位 → 数据键名"的映射传进来（来自 tables 的 布局 段）。
 * 不做父子换算、不做弹性、不搞排列：一个控件的位置只跟屏幕有关。
 * ==============================================*/

/* ==================== 用法 ====================
 * var place = require('./place.js');
 *
 * var F = tables.get('布局');            // { x:'横坐标', y:'纵坐标', w:'宽', h:'高' }
 * place.build(F, 对象数组, aspectOf);    // 每个对象多一个 rect（像素）
 * place.rectOf(F, 对象, aspectOf);       // 只算一个
 * ==============================================*/

/* ==================== 约定 ====================
 * 映射里的键固定是 x / y / w / h；值才是数据里的字段名
 * 值是相对屏幕的比例：x、w 对屏宽，y、h 对屏高
 * 只有一边尺寸时，用 aspectOf 给的原图比例补另一边
 * 空字符串和 "-" 都算没写
 * ==============================================*/

var screen = require('../boot/2/setCoordinateBase.js');

// 取比例；空和 "-" 都算没写
function ratio(v) {
  var s = String(v === undefined || v === null ? '' : v).trim();
  if (!s || s === '-') return NaN;
  return Number(s);
}

// 一个对象 → 像素矩形；缺数据返回 null（不兜底）
// F        - 映射 { x, y, w, h }
// obj      - 数据对象
// aspectOf - 可选，function (obj) → { w, h } 原图尺寸
function rectOf(F, obj, aspectOf) {
  if (!F || !F.x || !F.y || !F.w || !F.h) {
    console.error('[place] 映射不全（要 x / y / w / h），算不了');
    return null;
  }

  var who = obj['名字'] || '?';

  var x = ratio(obj[F.x]);      // 左上角，比例
  var y = ratio(obj[F.y]);
  var w = ratio(obj[F.w]);      // 尺寸，相对屏幕宽
  var h = ratio(obj[F.h]);      // 尺寸，相对屏幕高

  // 位置必须给，缺了就不知道该放哪
  if (isNaN(x) || isNaN(y)) {
    console.error('[place] ' + who + ' 缺 ' + F.x + ' / ' + F.y + '，跳过');
    return null;
  }

  var px = x * screen.screenW;
  var py = y * screen.screenH;
  var pw = isNaN(w) ? NaN : w * screen.screenW;
  var ph = isNaN(h) ? NaN : h * screen.screenH;

  // 只写一边尺寸：用原图比例补另一边
  if (isNaN(pw) || isNaN(ph)) {
    var a = (typeof aspectOf === 'function') ? aspectOf(obj) : null;

    if (a && a.w > 0 && a.h > 0) {
      if (isNaN(pw)) pw = ph * (a.w / a.h);
      if (isNaN(ph)) ph = pw * (a.h / a.w);
    }
  }

  if (isNaN(pw) || isNaN(ph)) {
    console.error('[place] ' + who + ' 尺寸定不下来（没写也没原图比例），跳过');
    return null;
  }

  return { x: px, y: py, w: pw, h: ph };
}

// 给一批对象算 rect；算不出来的不加 rect
function build(F, list, aspectOf) {
  if (!list || !list.length) return list;

  for (var i = 0; i < list.length; i++) {
    var r = rectOf(F, list[i], aspectOf);
    if (r) list[i].rect = r;
  }

  return list;
}

module.exports = {
  ratio: ratio,
  rectOf: rectOf,
  build: build,
};
