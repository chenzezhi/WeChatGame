'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据造出场景对象，登记到 scene。
 *
 * 场景对外只有两个方法：update(dt) 推进逻辑、paint(ctx) 画出来。
 * 第 7 步只认这两个，不知道里面是棋盘还是别的。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var layout = require('../../../support/layout.js');
var textToGrid = require('../../../support/textToGrid.js');
var screen = require('../../2/setCoordinateBase.js');

/* ==================== 约定 ====================
 * 输入：runtime 的 'data'（网格）
 * 产出：runtime 的 'scene'（场景对象）
 * 场景形状固定：{ update(dt), paint(ctx) }，别的方法不加
 * 字符怎么解释属于本步：换项目只改 COLORS，其它不动
 * 矩形用 0~1 比例，换像素只在本文件最后一处做
 * ==============================================*/

// 棋盘占屏幕哪一块，比例坐标
var BOARD_AREA = { x: 0.1, y: 0.15, w: 0.8, h: 0.5 };

// 字符 → 颜色。临时方案：以后换成贴图，只改 paint 里那一行
var COLORS = {
  g: '#7ac46b',   // 草地
  '.': '#e6e1d5', // 空地
};

// 什么都不做，给默认场景用
function noop() {}

// 按数据造出格子列表
// 返回 [{ ch: 字符, rect: 比例矩形 }, …]，行优先
function buildBlocks() {
  var blocks = [];
  var data = runtime.get('data');
  var grid = data && data.grid;

  // 没有数据就返回空，别让后面的步骤崩
  if (!grid) return blocks;

  // 每格一个矩形，块数由网格的行列决定
  var rects = layout.grid(BOARD_AREA, grid.h, grid.w);

  // 行优先配对：第 i 块 = 第 y 行第 x 列
  for (var y = 0; y < grid.h; y++) {
    for (var x = 0; x < grid.w; x++) {
      var i = y * grid.w + x;
      if (i >= rects.length) break;

      blocks.push({
        ch: textToGrid.at(grid, x, y), // 这一格是什么
        rect: rects[i],                // 这一格画在哪
      });
    }
  }

  return blocks;
}

// 比例矩形 → 逻辑像素
// rect - { x, y, w, h }，0~1 比例
// 返回 { x, y, w, h }，逻辑像素（ctx 已经按 dpr 变换过，不用再乘）
function toPixel(rect) {
  return {
    x: screen.px(rect.x, 'x'),
    y: screen.px(rect.y, 'y'),
    w: screen.px(rect.w, 'x'),
    h: screen.px(rect.h, 'y'),
  };
}

// 造场景
function create() {
  var blocks = buildBlocks();

  return {
    blocks: blocks,   // 棋盘的全部格子，调试时可以直接看

    // 推进逻辑：现在没有会动的东西
    update: noop,

    // 画出来：每格涂一个颜色
    paint: function (ctx) {
      if (!ctx) return;

      for (var i = 0; i < blocks.length; i++) {
        var p = toPixel(blocks[i].rect);
        ctx.fillStyle = COLORS[blocks[i].ch] || '#000000';
        ctx.fillRect(p.x, p.y, p.w, p.h);
      }
    },
  };
}

// 造好就登记，第 7 步从 'scene' 取
runtime.set('scene', create());
