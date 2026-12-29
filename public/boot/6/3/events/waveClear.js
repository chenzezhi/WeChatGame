'use strict';

/* ==================== 功能 ====================
 * 事件 wave.clear —— 一波清完：缩回原样 → 商店整块回来 → 三张卡换新（免费）。
 *
 * 怎么用：events/index.js 里按顺序 require 一次；由 parts/monsters.js 发出来。
 * 约定：参数 = 波次号（这一版不往下开波，第 4 天再接）。
 * ==============================================*/

var state = require('../parts/state.js');
var hooks = require('../../../../support/hooks.js');
var viewZoom = require('../../../../support/viewZoom.js');
var rowUtil = require('../parts/rowUtil.js');
var shopPanel = require('../parts/shopPanel.js');

module.exports = {
  rules: [
    { on: 'wave.clear', do: 'waveClear' },
  ],

  actions: {
    waveClear: function () {
      return function () {
        viewZoom.reset();
        shopPanel.restoreShop();
        shopPanel.rerollCards();
        rowUtil.roleRow('wave').text = state.waveLabel;

        hooks.emit('sound.play', 'place');

        console.log('[scene] wave clear -> shop back, zoom ' + viewZoom.get());
      };
    },
  },
};
