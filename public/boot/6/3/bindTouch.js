'use strict';

/* ==================== 功能 ====================
 * 触摸 —— 触摸板翻译成环境变量（阶段 / 命中项 / 坐标），交给触发表去比。
 *
 * 怎么用：bindTouch.bind(spots);  spots = [{ name, rect }]，rect 是比例
 * 约定：这里不认识事件名（发什么事件看 triggers/table.js 的 touch 那组）；
 *       按下了但没命中 → 不报 down；取消当抬起处理；没拖动过且抬起还在同一项 → 算点了一下（tap）。
 * ==============================================*/

var touch = require('../../../support/touch.js');
var hitTest = require('../../../support/hitTest.js');
var screen = require('../../2/setCoordinateBase.js');
var triggers = require('./triggers/index.js');

// 重新登记命中区（格子上的卡挪位置以后要刷新）
// spots - 可点区域：[{ name, rect: { x, y, w, h } }]，比例坐标，后登记的在上面
function refresh(spots) {
  hitTest.clear();

  for (var i = 0; i < spots.length; i++) hitTest.register(spots[i]);
}

// 绑定触摸（只调一次）
// spots - 初始的可点区域
function bind(spots) {
  refresh(spots);

  var downHit = null;   // 按下时命中的是谁（判断"点了一下"用）

  touch.bind({ w: screen.screenW, h: screen.screenH }, function (t) {
    // 按下：命中谁就报谁
    if (t.阶段 === '按下') {
      var hit = hitTest.at(t.x, t.y);
      downHit = hit ? hit.name : null;

      if (hit) triggers.runTouch({ phase: 'down', tap: false, name: hit.name, x: t.x, y: t.y });
      return;
    }

    if (t.阶段 === '拖动') {
      triggers.runTouch({ phase: 'move', tap: false, name: downHit || '', x: t.x, y: t.y });
      return;
    }

    if (t.阶段 === '抬起' || t.阶段 === '取消') {
      // 没拖动过、抬起还在同一块上 → 算点了一下
      var up = hitTest.at(t.x, t.y);
      var tapped = !!(downHit && !t.拖动过 && t.阶段 === '抬起' && up && up.name === downHit);

      triggers.runTouch({
        phase: 'up',
        tap: tapped,
        name: tapped ? downHit : (up ? up.name : ''),
        x: t.x,
        y: t.y,
      });

      downHit = null;
    }
  });
}

module.exports = {
  bind: bind,
  refresh: refresh,
};
