'use strict';

/* ==================== 功能 ====================
 * 主循环 —— 每帧只做一件事：推进逻辑 + 提交渲染
 *
 * 循环本身不含任何玩法，玩法通过 Ticker 和 Overlay 挂进来。
 * ==============================================*/

/* ==================== 用法 ====================
 * var Loop = require('./loop.js');
 * Loop.start(stage);
 * ==============================================*/

// 启动循环，永不返回
// stage - cax 舞台，每帧提交一次
function start(stage) {
  var Ticker = require('../core/ticker.js');
  var Overlay = require('../core/overlay.js');
  var ScreenLog = require('../core/screen-log.js');

  // 屏幕日志画在最上层，手机上随时能看到
  Overlay.onDraw(function (ctx) {
    ScreenLog.drawInto(ctx, stage.canvas);
  }, 90);

  frame();

  function frame() {
    // 1. 先推进逻辑：会动的东西在这一步改坐标
    Ticker.tick();

    // 2. 提交 cax：清屏并重画静态内容
    stage.update();

    // 3. 盖一层原生绘制，不会被 cax 清掉
    Overlay.paint(stage);

    // 4. 下一帧
    requestAnimationFrame(frame);
  }
}

module.exports = {
  start: start,
};
