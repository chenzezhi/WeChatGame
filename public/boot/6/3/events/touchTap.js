'use strict';

/* ==================== 功能 ====================
 * 事件 touch.tap —— 点了一下没拖：按命中项找到那一行，行里写了 tap 就转发成那个事件。
 *
 * 怎么用：events/index.js 里按顺序 require 一次。
 * 约定：按钮的事件名写在数据行的 tap 字段（如 shop.refresh / battle.start）。
 * ==============================================*/

var state = require('../parts/state.js');
var hooks = require('../../../../support/hooks.js');

module.exports = {
  rules: [
    { on: 'touch.tap', do: 'tap' },
  ],

  actions: {
    // 点击：行里写了 tap 就把那个事件发出去
    tap: function () {
      return function (arg) {
        var row = state.rowOf[arg && arg.name];
        if (!row || !row.tap) return;

        hooks.emit(row.tap, arg.name);
      };
    },
  },
};
