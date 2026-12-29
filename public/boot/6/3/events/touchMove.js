'use strict';

/* ==================== 功能 ====================
 * 事件 touch.move —— 拖动中：带着的那一组跟手。
 *
 * 怎么用：events/index.js 里按顺序 require 一次。
 * 约定：没在拖就什么都不做。
 * ==============================================*/

var state = require('../parts/state.js');
var ratioToPx = require('../../../../support/ratioToPx.js');

module.exports = {
  rules: [
    { on: 'touch.move', do: 'follow' },
  ],

  actions: {
    // 拖动：跟手
    follow: function () {
      return function (arg) {
        if (!state.dragging) return;

        state.drags[state.dragging].move(ratioToPx.px(arg.x, 'x'), ratioToPx.px(arg.y, 'y'));
      };
    },
  },
};
