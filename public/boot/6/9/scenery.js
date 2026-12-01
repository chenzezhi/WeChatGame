'use strict';

/* ==================== 功能 ====================
 * 第 6 步 9 地图装饰 —— 沿着屏幕边缘随机撒树和草丛。
 *
 * art.js 里写着 trees = ['sleepTree','tree1','tree2'] 就是给这个用的：
 * 不是写在数据表里的固定位置，而是运行起来随机撒一圈，每次开局都不一样。
 * ==============================================*/

/* ==================== 约定 ====================
 * 只撒在边缘带：上边一条、左右两条；棋盘和商店占的地方要避开
 * 尺寸随机、帧随机、数量固定 —— 够密就行，别把棋盘糊住
 * 画在 decor 层（棋盘之上、人物之下），一个常驻队列项
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var drawFrameMod = require('../../../support/drawFrame.js');
var screen = require('../../2/setCoordinateBase.js');
var ART = require('../../../../config/art.js');

var COUNT = 10;          // 撒几棵
var MIN_W = 0.10;        // 最小宽度（屏宽比例）
var MAX_W = 0.22;        // 最大宽度

var data = runtime.get('data') || {};
var frames = data.frames || {};
var assets = runtime.get('assets') || {};

// 树用的图集（art.js 的 mapAtlas）
var atlas = assets[ART.mapAtlas] || null;

// 棋盘和商店占掉的区域：撒树要避开
var BOARD = { x: 0.06, y: 0.20, w: 0.88, h: 0.44 };
var SHOP = { x: 0, y: 0.68, w: 1, h: 0.32 };

var trees = [];

// 点是不是落在禁区里
function blocked(x, y) {
  var r;
  var list = [BOARD, SHOP];
  var i;

  for (i = 0; i < list.length; i++) {
    r = list[i];
    if (x >= r.x - 0.04 && x <= r.x + r.w + 0.04 &&
        y >= r.y - 0.04 && y <= r.y + r.h + 0.04) return true;
  }

  return false;
}

// 随机撒一圈
function scatter() {
  var names = ART.trees || [];
  var n = 0;
  var guard = 0;

  if (!names.length || !frames) return;

  while (n < COUNT && guard < 400) {
    guard++;

    var x = Math.random();
    var y = Math.random() * 0.66 + 0.02;

    if (blocked(x, y)) continue;

    // 帧要真的在图集里
    var name = names[Math.floor(Math.random() * names.length)];
    if (!frames[name]) continue;

    trees.push({
      x: x,
      y: y,
      w: MIN_W + Math.random() * (MAX_W - MIN_W),
      帧: name,
    });

    n++;
  }
}

// 一个常驻项：把撒好的树全画出来
function draw(c) {
  var i;

  if (!atlas || !atlas.img) return;

  for (i = 0; i < trees.length; i++) {
    var t = trees[i];
    var f = frames[t['帧']];
    if (!f || !(f.w > 0)) continue;

    var w = screen.screenW * t.w;
    var h = w * (f.h / f.w);

    drawFrameMod.drawFrame(c, { img: atlas.img, frames: frames }, t['帧'], {
      x: t.x * screen.screenW - w / 2,
      y: t.y * screen.screenH - h,
      w: w,
      h: h,
    });
  }
}

scatter();
queue.add({ 层: queue.LAYER.decor, draw: draw });

console.log('[scenery] 撒了 ' + trees.length + ' 棵树');

module.exports = {
  trees: trees,
};
