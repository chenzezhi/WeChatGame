'use strict';

/* ==================== 功能 ====================
 * 事件 shop.refresh —— 点刷新按钮：扣银币 → 刷新价 +1 → 三张卡换新 → 补回被买空的卡位。
 *
 * 怎么用：events/index.js 里按顺序 require 一次；事件名写在 data/shop.js 按钮行的 tap 字段。
 * ==============================================*/

var hooks = require('../../../../support/hooks.js');
var rowUtil = require('../parts/rowUtil.js');
var shopPanel = require('../parts/shopPanel.js');

module.exports = {
  rules: [
    { on: 'shop.refresh', do: 'refresh' },
  ],

  actions: {
    refresh: function () {
      return function () {
        var wallet = rowUtil.roleRow('wallet');
        var price = rowUtil.roleRow('refreshPrice');

        wallet.text = String(Number(wallet.text) - Number(price.text));
        price.text = String(Number(price.text) + 1);

        shopPanel.rerollCards();
        shopPanel.restoreShop();

        hooks.emit('sound.play', 'place');

        console.log('[scene] refresh -> wallet ' + wallet.text + ', price ' + price.text);
      };
    },
  },
};
