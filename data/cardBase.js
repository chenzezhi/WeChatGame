'use strict';

/* ==================== 功能 ====================
 * 卡牌底座 —— 等级 → 底板帧名（1 青 / 2 绿 / 3 紫 / 4 金 / 5 红）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来；6/3/parts/cardStats.js 按等级取。
 * 写法：一行一个等级；base: true 的行就是这张表；frame 是图集 prop 里的帧名。
 * 约定：卡位和格子用同一套底板 —— 同一张卡挪到格子上颜色不变。
 * ==============================================*/

module.exports = {
  common: {
    base: true,
  },

  rows: [
    { level: 1, frame: 'prop_bg_1' },
    { level: 2, frame: 'prop_bg_2' },
    { level: 3, frame: 'prop_bg_3' },
    { level: 4, frame: 'prop_bg_4' },
    { level: 5, frame: 'prop_bg_5' },
  ],
};
