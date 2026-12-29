'use strict';

/* ==================== 功能 ====================
 * 事件 touch.down —— 按下命中区：抓住这一组开始拖（置顶 + 顶部显示属性）。
 *
 * 怎么用：events/index.js 里按顺序 require 一次。
 * 约定：一个文件 = 一条事件；导出 { rules, actions }，rules 是接线、actions 是 do 的实现。
 * ==============================================*/

var state = require('../parts/state.js');
var ratioToPx = require('../../../../support/ratioToPx.js');
var dragCards = require('../parts/dragCards.js');
var dragInfo = require('../parts/dragInfo.js');

module.exports = {
  rules: [
    { on: 'touch.down', do: 'grab' },
  ],

  actions: {
    // 按下：抓住这一组（开始拖）
    grab: function () {
      return function (arg) {
        var s = state.dragOf[arg.name];
        if (!s) return;

        state.dragging = s;
        state.drags[s].start(ratioToPx.px(arg.x, 'x'), ratioToPx.px(arg.y, 'y'));

        dragCards.raise(s);
        dragInfo.show(s);
      };
    },
  },
};
