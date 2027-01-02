'use strict';

/* ==================== 功能 ====================
 * 触发核对 —— 拿着触发表（table.js）比较环境变量，成立就发事件。
 *
 * 怎么用：state.walkers 每帧调 runFrame()；bindTouch.js 在触摸回调里调 runTouch(touch)。
 * 约定：runFrame 的行只在「不成立 → 成立」那一下发（防每帧重复）；
 *       runTouch 的每次回调都重来（触摸本身就是一次性的）；
 *       算错 / 名字写错直接报错。
 * ==============================================*/

var condExpr = require('../../../../support/condExpr.js');
var hooks = require('../../../../support/hooks.js');
var state = require('../parts/state.js');
var world = require('./world.js');
var table = require('./table.js');

// 每帧那几条上一次成不成立
var frameOn = [];

// 这一行带的事件参数
function argOf(row, scope) {
  if (!row.arg) return undefined;

  return condExpr.calc(row.arg, scope);
}

// 每帧比一次：不成立 → 成立 那一下发
function runFrame() {
  var scope = world.scopeOf();

  for (var i = 0; i < table.frame.length; i++) {
    var row = table.frame[i];
    var yes = !!condExpr.calc(row.when, scope);

    if (yes && !frameOn[i]) hooks.emit(row.emit, argOf(row, scope));
    frameOn[i] = yes;
  }

  state.arrivedCell = 0;   // 到格是「这一帧」的事，比对完就清掉
}

// 触摸回调那一刻比一次：touch = { phase, tap, name, x, y }
function runTouch(touch) {
  var scope = { touch: touch };

  for (var i = 0; i < table.touch.length; i++) {
    var row = table.touch[i];

    if (condExpr.calc(row.when, scope)) hooks.emit(row.emit, argOf(row, scope));
  }
}

module.exports = {
  runFrame: runFrame,
  runTouch: runTouch,
};
