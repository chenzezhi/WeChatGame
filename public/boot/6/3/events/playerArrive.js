'use strict';

/* ==================== 功能 ====================
 * 事件 player.arrive —— 人物走到格子：播脚步声 + 那格有武器就开火。
 *
 * 怎么用：events/index.js 里按顺序 require 一次；事件名写在 data/player.js 的 arrive 字段。
 * 约定：参数 = 到的格子编号（1 开始）。
 * ==============================================*/

var shoot = require('../parts/shoot.js');

module.exports = {
  rules: [
    { on: 'player.arrive', do: 'play', sound: 'step' },
    { on: 'player.arrive', do: 'shoot' },
  ],

  actions: {
    // 开火：参数 = 人物到的格子编号
    shoot: function () {
      return function (cellNo) {
        shoot.fire(cellNo);
      };
    },
  },
};
