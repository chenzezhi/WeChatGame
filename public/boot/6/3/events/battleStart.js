'use strict';

/* ==================== 功能 ====================
 * 事件 battle.start —— 点开始战斗：缩战场 → 商店整块藏起来 → 开第 1 波。
 *
 * 怎么用：events/index.js 里按顺序 require 一次；事件名写在 data/shop.js 按钮行的 tap 字段。
 * 约定：缩放倍数取 role: battle 那一行的 zoom；波次文字原文记在 state.waveLabel。
 * ==============================================*/

var state = require('../parts/state.js');
var viewZoom = require('../../../../support/viewZoom.js');
var rowUtil = require('../parts/rowUtil.js');
var shopPanel = require('../parts/shopPanel.js');
var monsters = require('../parts/monsters.js');

module.exports = {
  rules: [
    { on: 'battle.start', do: 'battleStart' },
  ],

  actions: {
    battleStart: function () {
      return function () {
        var battle = rowUtil.roleRow('battle');

        viewZoom.set(battle.zoom);
        shopPanel.hideShop();

        // 记下波次文字的原文（清波后改回去）
        if (state.waveLabel === null) state.waveLabel = rowUtil.roleRow('wave').text;

        monsters.startWave(1);

        console.log('[scene] battle start, zoom ' + viewZoom.get());
      };
    },
  },
};
