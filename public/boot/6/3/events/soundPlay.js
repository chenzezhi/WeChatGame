'use strict';

/* ==================== 功能 ====================
 * 事件 sound.play —— 播一段音效：参数就是音效名（或 { name, loop, volume }）。
 *
 * 怎么用：events/index.js 里按顺序 require 一次；别处只写 hooks.emit('sound.play', 'place')。
 * 约定：音效名对应 data/sound.js 里的 name；找不到由 soundMixer 报错。
 * ==============================================*/

var soundMixer = require('../../../../support/soundMixer.js');

module.exports = {
  rules: [
    { on: 'sound.play', do: 'sound' },
  ],

  actions: {
    // 音效：名字从事件参数来
    sound: function () {
      return function (arg) {
        var name = typeof arg === 'string' ? arg : (arg && arg.name);
        var opt = (arg && typeof arg === 'object') ? arg : null;

        soundMixer.play(name, opt);
      };
    },
  },
};
