'use strict';

/* ==================== 功能 ====================
 * 区域 → 矩形
 *
 * 把屏幕上一块矩形区域切成若干小块，告诉每一块的左上角和宽高。
 * 只算几何：不画、不认识内容、不认识数据类型。
 * ==============================================*/

/* ==================== 用法 ====================
 * var layout = require('./layout.js');
 *
 * 区域（比例坐标，0~1，原点左上）
 *     { x: 0.1, y: 0.2, w: 0.8, h: 0.4 }
 *
 * 切成 3 行 4 列
 *     var blocks = layout.grid(area, 3, 4);   → 12 个矩形
 *
 * 带格间距（0.15 = 每格缩进一成半，格子之间就出现缝）
 *     var blocks = layout.grid(area, 3, 4, 0.15);
 *
 * 每块长这样
 *     { x: 0.1, y: 0.2, w: 0.2, h: 0.1333 }
 *
 * 以后加模式 = 加函数，不改 grid
 *     layout.row(area, 3)      竖排三块
 *     layout.column(area, 3)   横排三块
 *     layout.free(list)        原样返回
 * ==============================================*/

/* ==================== 约定 ====================
 * 坐标一律 0~1 比例，跟第 2 步 setCoordinateBase 一致
 * 顺序固定行优先：先从左到右，再从上到下
 *     第 i 块 = 第 floor(i/列) 行、第 i%列 列
 * 只在区域内部切：不越界、不重叠、不留缝
 * 区域宽或高不是正数 → 返回空数组
 * 行或列不是正整数   → 返回空数组（小数按 floor 取整）
 * 间距是“占每格的比例”，不是绝对尺寸：0.1 = 每格缩进 5%，合计留出 10% 的缝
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

// 把区域按一个方向排成一串，带内边距和元素之间的边距
// area  - 区域 { x, y, w, h }，比例坐标
// items - [{ 尺寸, 外边距 }]，尺寸/外边距都是比例
//          尺寸：沿排列方向的长度占区域的比例
//          外边距：占区域**主方向**长度的比例，缺省 0
// opts  - { 方向: '横' | '竖', 内边距: 比例, 边距模式: 0 | 1 }
// 返回 { x, y, w, h } 的数组，顺序和 items 一致
//
// 边距模式（相邻两个间距怎么算）：
//   0  取两者大的那个（默认，跟网页 margin 重叠一样）
//   1  两个相加
// 这个模式对内边距和外边距一视同仁：边缘处也算"内边距 vs 外边距"
function flow(area, items, opts) {
  var out = [];
  if (!area || !(area.w > 0) || !(area.h > 0) || !items || !items.length) return out;

  opts = opts || {};

  var row = opts.方向 !== '竖';                              // 默认横排
  var pad = (opts.内边距 > 0) ? opts.内边距 : 0;
  var sum = String(opts.边距模式) === '1';                    // 0 取最大，1 叠加

  // 主方向：横排是宽，竖排是高
  var mainStart = row ? area.x : area.y;
  var mainLen = row ? area.w : area.h;

  // 交叉方向：内边距直接缩进去，两种模式一样
  var crossLen0 = row ? area.h : area.w;
  var crossStart = (row ? area.y : area.x) + crossLen0 * pad;
  var crossLen = crossLen0 * (1 - pad * 2);

  var padMain = mainLen * pad;   // 内边距在主方向上占的长度

  var pos = mainStart;
  var prev = padMain;            // 起点把内边距当成"前一个间距"
  var i;

  for (i = 0; i < items.length; i++) {
    var size = mainLen * (items[i].尺寸 || 0);
    var margin = mainLen * (items[i].外边距 || 0);

    // 相邻两个间距怎么算：模式对内边距和外边距一视同仁
    var gap = sum ? (prev + margin) : Math.max(prev, margin);
    pos += gap;

    if (row) {
      out.push({ x: pos, y: crossStart, w: size, h: crossLen });
    } else {
      out.push({ x: crossStart, y: pos, w: crossLen, h: size });
    }

    pos += size;
    prev = margin;
  }

  return out;
}

module.exports = {
  grid: grid,
  flow: flow,
};
