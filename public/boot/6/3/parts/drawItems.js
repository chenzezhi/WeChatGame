'use strict';

/* ==================== 功能 ====================
 * 画法 —— 「一项怎么画」的那些闭包，外加"战场缩放"的包装。
 *
 * 怎么用：var drawItems = require('./drawItems.js');
 *         queue.add({ layer, draw: drawItems.makeDraw(asset, list) });
 * 约定：只产函数，不认识数据从哪来；出图只走 drawFrame / drawText。
 * ==============================================*/

var drawFrame = require('../../../../support/drawFrame.js').drawFrame;
var drawText = require('../../../../support/drawText.js');
var viewZoom = require('../../../../support/viewZoom.js');
var screen = require('../../../2/setCoordinateBase.js');

// 一组 { rect, frame } → 逐个画
// asset - { img, frames }；list - [{ rect, frame }]
function makeDraw(asset, list) {
  return function (ctx) {
    for (var i = 0; i < list.length; i++) {
      drawFrame(ctx, asset, list[i].frame, list[i].rect);
    }
  };
}

// 单图的一项：帧名每帧从行上读（刷新换卡才生效）
// 行上有 animRun 就是帧动画：按当前时刻算该画哪一帧；有 rotate 就转（绕矩形中心）
function makeSingleDraw(asset, row, rect) {
  var transform = row.rotate ? { rotate: row.rotate } : undefined;

  return function (ctx) {
    var name = row.animRun ? row.animRun.at(Date.now()) : (row.frame || 'default');

    drawFrame(ctx, asset, name, rect, transform);
  };
}

// 文字的一项：每次画都读 row.text（扣钱、刷新这类改动才生效）
function makeTextDraw(row, point, style) {
  return function (ctx) {
    drawText.draw(ctx, String(row.text), point, style);
  };
}

// 战场的东西画的时候套一层缩放（绕屏幕中心）；别的行原样返回
function wrapZoom(row, drawFn) {
  if (!row || row.part !== 'field') return drawFn;

  return function (ctx) {
    var k = viewZoom.get();

    if (!k || k === 1) {
      drawFn(ctx);
      return;
    }

    ctx.save();
    ctx.translate(screen.screenW / 2, screen.screenH / 2);
    ctx.scale(k, k);
    ctx.translate(-screen.screenW / 2, -screen.screenH / 2);
    drawFn(ctx);
    ctx.restore();
  };
}

module.exports = {
  makeDraw: makeDraw,
  makeSingleDraw: makeSingleDraw,
  makeTextDraw: makeTextDraw,
  wrapZoom: wrapZoom,
};
