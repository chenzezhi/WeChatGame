'use strict';

/* ==================== 功能 ====================
 * 触摸 —— 触摸板翻译成命中，再发成事件（touch.down / touch.move / touch.up）。
 *
 * 怎么用：bindTouch.bind(spots);  spots = [{ name, rect }]，rect 是比例
 * 约定：只发事件，不知道谁在听、更不知道要干什么；
 *       按下了但没命中 → 不发 down；取消当抬起处理。
 * ==============================================*/

var touch = require('../../../support/touch.js');
var hitTest = require('../../../support/hitTest.js');
var hooks = require('../../../support/hooks.js');
var screen = require('../../2/setCoordinateBase.js');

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
      if (hit) hooks.emit('touch.down', { name: hit.name, x: t.x, y: t.y });
      return;
    }

    if (t.阶段 === '拖动') {
      hooks.emit('touch.move', { x: t.x, y: t.y });
      return;
    }

    if (t.阶段 === '抬起' || t.阶段 === '取消') {
      // 没拖动过、抬起还在同一块上 → 算点了一下
      if (downHit && !t.拖动过 && t.阶段 === '抬起') {
        var up = hitTest.at(t.x, t.y);
        if (up && up.name === downHit) hooks.emit('touch.tap', { name: downHit, x: t.x, y: t.y });
      }

      downHit = null;
      hooks.emit('touch.up', { x: t.x, y: t.y });
    }
  });
}

module.exports = {
  bind: bind,
  refresh: refresh,
};
