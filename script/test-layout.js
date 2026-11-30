'use strict';

/* ==================== 功能 ====================
 * layout 自检 —— 验证网格模式算出来的几何对不对
 *
 * 只回答"通过"或"第几条不通过、期望多少、实际多少"。
 * 不测性能、不测画图，只测数与数之间的关系。
 * ==============================================*/

/* ==================== 用法 ====================
 *     node script/test-layout.js
 *
 * 全部通过退出码 0，有一条不通过退出码 1。
 * ==============================================*/

var path = require('path');

// 脚本在 script/ 里，工具在 public/support/ 里，用绝对路径引
var SUPPORT = path.join(__dirname, '..', 'public', 'support');
var layout = require(path.join(SUPPORT, 'layout.js'));
var textToGrid = require(path.join(SUPPORT, 'textToGrid.js'));

var fails = 0;   // 不通过的条数，最后决定退出码
var index = 0;   // 用例序号，报错时好定位

// 比一个数，允许浮点误差
// actual - 实际值
// expect - 期望值
// name   - 这一条叫什么
function near(actual, expect, name) {
  if (Math.abs(actual - expect) < 1e-9) return;
  fails++;
  console.log('  ✗ ' + name + '：期望 ' + expect + '，实际 ' + actual);
}

// 比一个数／字符串／布尔，严格相等
function eq(actual, expect, name) {
  if (actual === expect) return;
  fails++;
  console.log('  ✗ ' + name + '：期望 ' + expect + '，实际 ' + actual);
}

// 造一个新用例：打印标题，返回序号
function group(title) {
  index++;
  console.log(index + '. ' + title);
}

// ---------------------------------------------------------------- 1 等分
group('全屏切 2×2，每块应该正好四分之一');
var a = layout.grid({ x: 0, y: 0, w: 1, h: 1 }, 2, 2);
eq(a.length, 4, '块数');
near(a[0].x, 0, '第 1 块 x');
near(a[0].y, 0, '第 1 块 y');
near(a[1].x, 0.5, '第 2 块 x');
near(a[3].y, 0.5, '第 4 块 y');
near(a[0].w, 0.5, '每块宽');
near(a[0].h, 0.5, '每块高');

// ---------------------------------------------------------------- 2 行优先
group('行优先：第 i 块 = 第 floor(i/列) 行、第 i%列 列');
var b = layout.grid({ x: 0, y: 0, w: 1, h: 1 }, 3, 4);
eq(b.length, 12, '块数');
near(b[0].x, 0, '第 0 块在左上');
near(b[1].x, 0.25, '第 1 块往右一格');
near(b[4].x, 0, '第 5 块是第二行第一格（index 4）');
near(b[4].y, 1 / 3, '第 5 块往下 1/3');
near(b[11].x, 0.75, '第 11 块在最右');
near(b[11].y, 2 / 3, '第 11 块在最下');

// ---------------------------------------------------------------- 3 偏移区域
group('区域有偏移时，子块跟着偏');
var area = { x: 0.1, y: 0.2, w: 0.8, h: 0.4 };
var c = layout.grid(area, 3, 4);
eq(c.length, 12, '块数');
near(c[0].x, 0.1, '第 1 块 x 跟区域对齐');
near(c[0].y, 0.2, '第 1 块 y 跟区域对齐');
near(c[0].w, 0.2, '每块宽 = 0.8/4');
near(c[0].h, 0.4 / 3, '每块高 = 0.4/3');
near(c[11].x + c[11].w, 0.9, '最后一块右边缘 = 区域右边缘');
near(c[11].y + c[11].h, 0.6, '最后一块下边缘 = 区域下边缘');

// ---------------------------------------------------------------- 4 不越界
group('所有块都落在区域内部');
var out = 0;
for (var i = 0; i < c.length; i++) {
  if (c[i].x < area.x - 1e-9) out++;
  if (c[i].y < area.y - 1e-9) out++;
  if (c[i].x + c[i].w > area.x + area.w + 1e-9) out++;
  if (c[i].y + c[i].h > area.y + area.h + 1e-9) out++;
}
eq(out, 0, '越界的块数');

// ---------------------------------------------------------------- 5 非法输入
group('非法输入一律返回空数组');
eq(layout.grid({ x: 0, y: 0, w: 0, h: 1 }, 2, 2).length, 0, '宽为 0');
eq(layout.grid({ x: 0, y: 0, w: 1, h: -1 }, 2, 2).length, 0, '高为负');
eq(layout.grid({ x: 0, y: 0, w: 1, h: 1 }, 0, 2).length, 0, '行数为 0');
eq(layout.grid({ x: 0, y: 0, w: 1, h: 1 }, 2, -3).length, 0, '列数为负');
eq(layout.grid(null, 2, 2).length, 0, '区域为 null');
eq(layout.grid({ x: 0, y: 0, w: 1, h: 1 }, 2.7, 3.2).length, 6, '小数按 floor 取整');

// ---------------------------------------------------------------- 6 与字符图配对
group('和 textToGrid 配对：块数相等，顺序对得上');
var grid = textToGrid.parse('gggg\ng..g\ngggg');
var blocks = layout.grid({ x: 0, y: 0, w: 1, h: 1 }, grid.h, grid.w);
eq(blocks.length, grid.w * grid.h, '块数 = 宽 × 高');

// 第 i 块 应该拿到 at(列, 行) 那个字符
var wrong = 0;
for (var y = 0; y < grid.h; y++) {
  for (var x = 0; x < grid.w; x++) {
    var i = y * grid.w + x;           // 行优先的序号
    if (i >= blocks.length) continue;
    // 用块的位置反推它应该是第几行第几列
    var col = Math.round((blocks[i].x - 0) / blocks[i].w);
    var row = Math.round((blocks[i].y - 0) / blocks[i].h);
    if (col !== x || row !== y) wrong++;
  }
}
eq(wrong, 0, '位置算错的块数');

// ---------------------------------------------------------------- 结果
console.log('');
if (fails === 0) {
  console.log('全部通过（' + index + ' 组用例）');
  process.exit(0);
}
console.log('不通过 ' + fails + ' 条');
process.exit(1);
