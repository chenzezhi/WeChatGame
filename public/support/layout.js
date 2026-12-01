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
// opts  - { 方向: '横' | '竖', 内边距: 比例, 重叠: '最大' | '叠加' }
// 返回 { x, y, w, h } 的数组，顺序和 items 一致
//
// 重叠（两个相邻外边距怎么算）：
//   '最大'  取两者大的那个（跟网页 margin 重叠一样，默认）
//   '叠加'  两个相加
function flow(area, items, opts) {
  var out = [];
  if (!area || !(area.w > 0) || !(area.h > 0) || !items || !items.length) return out;

  opts = opts || {};

  var row = opts.方向 !== '竖';                 // 默认横排
  var pad = (opts.内边距 > 0) ? opts.内边距 : 0;
  var sum = opts.重叠 === '叠加';

  // 内边距：四周都缩进去，比例按各自的轴算
  var padX = area.w * pad;
  var padY = area.h * pad;
  var inner = {
    x: area.x + padX,
    y: area.y + padY,
    w: area.w - padX * 2,
    h: area.h - padY * 2,
  };

  var mainLen = row ? inner.w : inner.h;   // 排列方向上的总长度
  var cursor = row ? inner.x : inner.y;    // 当前排到哪了
  var prevMargin = 0;                      // 上一个元素的边距

  for (var i = 0; i < items.length; i++) {
    var size = mainLen * (items[i].尺寸 || 0);
    var margin = mainLen * (items[i].外边距 || 0);

    // 两个相邻外边距怎么重叠
    var gap = sum ? (prevMargin + margin) : Math.max(prevMargin, margin);
    cursor += gap;

    if (row) {
      out.push({ x: cursor, y: inner.y, w: size, h: inner.h });
    } else {
      out.push({ x: inner.x, y: cursor, w: inner.w, h: size });
    }

    cursor += size;
    prevMargin = margin;
  }

  return out;
}

module.exports = {
  grid: grid,
  flow: flow,
};
