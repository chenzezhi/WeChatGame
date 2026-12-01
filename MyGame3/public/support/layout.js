'use strict';

/* ==================== 功能 ====================
 * 区域 → 矩形
 *
 * 把屏幕上一块矩形区域切成若干小块，告诉每一块的左上角和宽高。
 * 只算几何：不画、不认识内容、不认识数据类型。
 * 单位无关：传比例就是比例，传像素就是像素，只做加减乘。
 * ==============================================*/

/* ==================== 用法 ====================
 * var layout = require('./layout.js');
 *
 * 切成 3 行 4 列，带格间距
 *     layout.grid({x:0,y:0,w:1,h:1}, 3, 4, 0.15)   → 12 个矩形
 *
 * 把一串东西排成一行，靠内容自己撑出总尺寸
 *     layout.pack([
 *       { 主: 100, 交叉: 80, 边距: 6 },
 *       { 主: 100, 交叉: 80, 边距: 6 },
 *     ], { 方向: '横', 内边距: 8 })
 *     → { rects: [{x:8,y:8,...}, {x:114,y:8,...}], w: 222, h: 96 }
 * ==============================================*/

/* ==================== 约定 ====================
 * 坐标一律 0~1 比例，跟第 2 步 setCoordinateBase 一致
 * 顺序固定行优先：先从左到右，再从上到下
 *     第 i 块 = 第 floor(i/列) 行、第 i%列 列
 * 只在区域内部切：不越界、不重叠、不留缝
 * 区域宽或高不是正数 → 返回空数组
 * 行或列不是正整数   → 返回空数组（小数按 floor 取整）
 * 间距是"占每格的比例"，不是绝对尺寸：0.1 = 每格缩进 5%，合计留出 10% 的缝
 * 间距大于 0.9 时按 0.9 算，不会把格子缩没
 * ==============================================*/

// 把区域按 行 × 列 等分，返回全部小块
// area - 区域 { x, y, w, h }，比例坐标
// rows - 行数，正整数
// cols - 列数，正整数
// gap  - 可选，格间距占每格的比例，0~0.9，默认 0（贴在一起）
// 返回 { x, y, w, h } 的数组，共 rows*cols 个，行优先
//      grid({x:0,y:0,w:1,h:1}, 2, 2)
//      → [{x:0,   y:0,   w:0.5, h:0.5},
//         {x:0.5, y:0,   w:0.5, h:0.5},
//         {x:0,   y:0.5, w:0.5, h:0.5},
//         {x:0.5, y:0.5, w:0.5, h:0.5}]
function grid(area, rows, cols, gap) {
  var out = [];

  // 区域必须是正的宽高
  if (!area || !(area.w > 0) || !(area.h > 0)) return out;

  // 行列取整，不是正数就没得切
  rows = Math.floor(rows);
  cols = Math.floor(cols);
  if (!(rows > 0) || !(cols > 0)) return out;

  // 每块的大小，所有块一样
  var w = area.w / cols;
  var h = area.h / rows;

  // 间距：占每格的比例，两边各缩一半；上限 0.9，免得格子被缩没
  var g = (typeof gap === 'number' && gap > 0) ? Math.min(gap, 0.9) : 0;
  var insetX = w * g / 2;
  var insetY = h * g / 2;

  // 行优先：外层是行，内层是列
  for (var r = 0; r < rows; r++) {
    for (var c = 0; c < cols; c++) {
      out.push({
        x: area.x + c * w + insetX,
        y: area.y + r * h + insetY,
        w: w - insetX * 2,
        h: h - insetY * 2,
      });
    }
  }

  return out;
}

// 把一串东西沿一个方向排开，顺便算出内容占了多大
// items - [{ 主: 主方向长度, 交叉: 交叉方向长度, 边距: 外边距 }]，单位任意
// opts  - { 方向: '横' | '竖', 内边距, 交叉内边距, 边距模式: '0' | '1' }
//           交叉内边距不写就跟 内边距 一样
//           边距模式 0 取两者大的（默认，像网页 margin 重叠），1 两个相加
// 返回 { rects: [{x, y, w, h}], w, h }
//      原点在内容左上角（不含容器位置），w/h 是内容撑出来的总尺寸
function pack(items, opts) {
  opts = opts || {};

  var row = opts.方向 !== '竖';
  var pad = (opts.内边距 > 0) ? opts.内边距 : 0;
  var padCross = (opts.交叉内边距 === undefined) ? pad
    : ((opts.交叉内边距 > 0) ? opts.交叉内边距 : 0);
  var sum = String(opts.边距模式) === '1';

  var out = [];
  var crossMax = 0;
  var pos = 0;
  var prev = pad;   // 起点把内边距当成"前一个间距"，所以 pos 从 0 起
  var i;

  for (i = 0; i < (items || []).length; i++) {
    var it = items[i];
    var margin = (it.边距 > 0) ? it.边距 : 0;

    // 相邻两个间距怎么算：模式对内边距和外边距一视同仁
    pos += sum ? (prev + margin) : Math.max(prev, margin);

    if (row) out.push({ x: pos, y: padCross, w: it.主, h: it.交叉 });
    else out.push({ x: padCross, y: pos, w: it.交叉, h: it.主 });

    pos += it.主;
    prev = margin;
    if (it.交叉 > crossMax) crossMax = it.交叉;
  }

  var main = pos + pad;
  var cross = crossMax + padCross * 2;

  return row ? { rects: out, w: main, h: cross } : { rects: out, w: cross, h: main };
}

module.exports = {
  grid: grid,
  pack: pack,
};
