'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据造出场景对象，并且把要画的东西登记进渲染队列。
 *
 * 场景对外只有一个方法：update(dt)。
 * 画不在这里：这里只负责"造"和"报名"，以及每帧改一改状态。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var layout = require('../../../support/layout.js');
var textToGrid = require('../../../support/textToGrid.js');
var screen = require('../../2/setCoordinateBase.js');
var screenLog = require('../../1/enableScreenLog.js');
var drawFrame = require('../../../support/drawFrame.js').drawFrame;

/* ==================== 约定 ====================
 * 输入：runtime 的 'data'（网格 / 清单 / 图集帧表）、'assets'（素材对象）
 * 产出：runtime 的 'scene'（场景对象），以及若干条渲染队列项
 * 场景形状固定：{ update(dt) }，别的方法不加
 * 位置一律用 0~1 比例，换像素只在 toPixel 和 screen.px 里做
 * 字符 → 帧名的对应关系是本项目的事，全集中在这里
 * ==============================================*/

// 棋盘在屏幕上的位置（宽高按格子是正方形来算）
var BOARD_X = 0.1;     // 左边缘，比例
var BOARD_Y = 0.15;    // 上边缘，比例
var BOARD_W = 0.8;     // 宽度，比例

// 字符 → 图集帧名。没有图集时退回颜色
var CELL_FRAME = {
  g: 'gridBg1',   // 草地
  '.': 'gridBg2', // 空地
};

// 字符 → 颜色（没有图集时的兜底）
var COLORS = {
  g: '#7ac46b',
  '.': '#e6e1d5',
};

// 日志层的排版参数
var LOG_LINE_H = 14;   // 行高，单位逻辑像素
var LOG_PAD = 6;       // 底条内边距
var LOG_MAX = 8;       // 最多显示几行，超了丢最早的

// 人物参数
var PLAYER_W = 0.14;       // 人物在屏幕上的宽度，占屏宽的比例
var PLAYER_Y = 0.72;       // 人物脚底所在的纵向位置，比例
var PLAYER_MIN = 0.05;     // 走到最左边这个比例就掉头
var PLAYER_MAX = 0.81;     // 走到最右边这个比例就掉头
var PLAYER_SPEED = 0.0002; // 每毫秒移动多少比例

// 人物状态：只有一个横坐标和方向
var player = {
  x: 0.2,    // 横向位置，0~1
  dir: 1,    // 1 向右，-1 向左
};

// 算棋盘区域：让每个格子都是正方形
// grid - { w, h } 网格尺寸
// 返回 { x, y, w, h }，比例坐标
function boardArea(grid) {
  if (!grid || !grid.w || !grid.h) return { x: BOARD_X, y: BOARD_Y, w: BOARD_W, h: BOARD_W };

  var cellPx = screen.px(BOARD_W, 'x') / grid.w;   // 每格多少像素宽
  var hPx = cellPx * grid.h;                       // 整个棋盘多少像素高

  return { x: BOARD_X, y: BOARD_Y, w: BOARD_W, h: hPx / screen.screenH };
}

// 按数据造出格子列表
// 返回 [{ ch: 字符, rect: 比例矩形 }, …]，行优先
function buildBlocks() {
  var blocks = [];
  var data = runtime.get('data');
  var grid = data && data.grid;

  // 没有数据就返回空，别让后面的步骤崩
  if (!grid || !grid.w || !grid.h) return blocks;

  var rects = layout.grid(boardArea(grid), grid.h, grid.w);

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
// 返回 { x, y, w, h }，逻辑像素
function toPixel(rect) {
  return {
    x: screen.px(rect.x, 'x'),
    y: screen.px(rect.y, 'y'),
    w: screen.px(rect.w, 'x'),
    h: screen.px(rect.h, 'y'),
  };
}

// 取格子要用的素材：图（来自 assets）+ 帧表（来自 data）
// 两样都有才算数，缺一样就返回 null，由调用方退回颜色
function cellAsset() {
  var assets = runtime.get('assets') || {};
  var data = runtime.get('data') || {};
  var img = assets.map;
  if (!img || !img.img || !data.frames) return null;
  return { img: img.img, frames: data.frames };
}

// 画棋盘：有图集就贴图，没有就涂颜色
// ctx      - 2D 上下文
// blocks   - 格子列表
// asset    - { img, frames } 或 null
function drawBlocks(ctx, blocks, asset) {
  for (var i = 0; i < blocks.length; i++) {
    var p = toPixel(blocks[i].rect);
    var ch = blocks[i].ch;

    if (asset) {
      drawFrame(ctx, asset, CELL_FRAME[ch] || 'gridBg1', p);
    } else {
      ctx.fillStyle = COLORS[ch] || '#000000';
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }
  }
}

// 画人物：按当前横坐标贴图，宽度固定，高度按图片比例算
// ctx - 2D 上下文
function drawPlayer(ctx) {
  var assets = runtime.get('assets') || {};
  var girl = assets.girl;

  // 没有素材就什么都不画，别崩
  if (!girl || !girl.img) return;

  var w = screen.px(PLAYER_W, 'x');
  var h = w * (girl.img.height || 1) / (girl.img.width || 1);

  drawFrame(ctx, girl, 'default', {
    x: screen.px(player.x, 'x'),
    y: screen.px(PLAYER_Y, 'y') - h,
    w: w,
    h: h,
  });
}

// 画屏幕日志：贴在最上面一层
// ctx - 2D 上下文
function drawLog(ctx) {
  var lines = screenLog.lines;
  if (!lines.length) return;

  var start = Math.max(0, lines.length - LOG_MAX);
  var count = lines.length - start;
  var w = screen.screenW;

  ctx.save();

  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, w, count * LOG_LINE_H + LOG_PAD * 2);

  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  for (var i = start; i < lines.length; i++) {
    ctx.fillStyle = lines[i].isError ? '#ff8080' : '#7bd88f';
    ctx.fillText(lines[i].text.slice(0, 60), LOG_PAD, LOG_PAD + (i - start) * LOG_LINE_H);
  }

  ctx.restore();
}

// 推进人物：往当前方向走，撞到边界就掉头
// dt - 距上一帧的毫秒数
function updatePlayer(dt) {
  player.x += player.dir * PLAYER_SPEED * dt;

  if (player.x > PLAYER_MAX) {
    player.x = PLAYER_MAX;
    player.dir = -1;
  } else if (player.x < PLAYER_MIN) {
    player.x = PLAYER_MIN;
    player.dir = 1;
  }
}

// 造场景
function create() {
  var blocks = buildBlocks();
  var assets = runtime.get('assets') || {};
  var cells = cellAsset();

  // 报名：底图层，铺满整个屏幕
  if (assets.bg) {
    queue.add({
      层: queue.LAYER.bg,
      draw: function (ctx) {
        drawFrame(ctx, assets.bg, 'default', {
          x: 0, y: 0, w: screen.screenW, h: screen.screenH,
        });
      },
    });
  }

  // 报名：棋盘层
  queue.add({
    层: queue.LAYER.board,
    draw: function (ctx) {
      drawBlocks(ctx, blocks, cells);
    },
  });

  // 报名：人物层
  if (assets.girl) {
    queue.add({
      层: queue.LAYER.player,
      draw: drawPlayer,
    });
  }

  // 报名：日志层，永远最上
  queue.add({
    层: queue.LAYER.log,
    draw: drawLog,
  });

  return {
    blocks: blocks,

    // 推进逻辑：目前只有人物会动
    update: function (dt) {
      updatePlayer(dt);
    },
  };
}

// 造好就登记，第 7 步从 'scene' 取
runtime.set('scene', create());

// 打点：队列里排了几项，顺序是什么（从下到上）
var ITEMS = queue.list();
var LAYERS = [];
for (var i = 0; i < ITEMS.length; i++) LAYERS.push(ITEMS[i].层);
console.log('[scene] 队列 ' + ITEMS.length + ' 项，层号 ' + LAYERS.join(','));
