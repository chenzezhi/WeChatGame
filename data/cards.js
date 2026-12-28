'use strict';

/* ==================== 功能 ====================
 * 卡位数据 —— 三张卡（底座 + 武器图标 + 数量角标）+ 银币图标 + 价格。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来（公共字段由 expandCommon 展开）。
 * 写法：最外层 common 是全局（所有组都吃），每组 common 只归本组，rows 只写不一样的键。
 *       dx / dy 是整体偏移（比例）：整块偏了改这两处就行，不用逐行改。
 *       底座和图标必须给同样的 x / y / w / h，否则两张图会错位/被拉变形。
 * 约定：键名一律英文。
 * ==============================================*/

module.exports = {
  common: {
    color: '#ffffff',
    dx: 0.05,
    dy: 0.07,
  },

  groups: [
    // 三个卡牌底座（在图标下面，先画）
    {
      common: {
        image: 'public/assets/合图/武器和格子底座.png',
        frames: 'prop',
        y: 0.74,
        w: 0.19,
        h: 0.088,
        drag: true,
      },
      rows: [
        { name: 'base1', x: 0.138, frame: 'prop_bg_2', slot: 1 },
        { name: 'base2', x: 0.364, frame: 'prop_bg_1', slot: 2 },
        { name: 'base3', x: 0.592, frame: 'prop_bg_3', slot: 3 },
      ],
    },

    // 三张卡牌的武器图标
    {
      common: {
        image: 'public/assets/合图/武器和格子底座.png',
        frames: 'prop',
        y: 0.74,
        w: 0.19,
        h: 0.088,
        drag: true,
      },
      rows: [
        { name: 'card1', x: 0.138, frame: 'prop_icon_281', slot: 1, role: 'icon' },
        { name: 'card2', x: 0.364, frame: 'prop_icon_252', slot: 2, role: 'icon' },
        { name: 'card3', x: 0.592, frame: 'prop_icon_132', slot: 3, role: 'icon' },
      ],
    },

    // 三个数量角标（卡牌右下角：×1 先占位，以后换成等级对应的数量）
    // 它算卡的一部分 → 也跟着拖
    {
      common: {
        y: 0.798,
        w: 0.05,
        h: 0.03,
        size: 0.04,
        drag: true,
      },
      rows: [
        { name: 'count1', text: '×1', x: 0.278, slot: 1 },
        { name: 'count2', text: '×1', x: 0.504, slot: 2 },
        { name: 'count3', text: '×1', x: 0.732, slot: 3 },
      ],
    },

    // 三个银币图标（贴在价格数字左边）
    {
      common: {
        image: 'public/assets/银币.png',
        y: 0.84,
        w: 0.045,
      },
      rows: [
        { name: 'coin1', x: 0.183, slot: 1 },
        { name: 'coin2', x: 0.409, slot: 2 },
        { name: 'coin3', x: 0.637, slot: 3 },
      ],
    },

    // 三个价格数字（在银币图标右边）
    {
      common: {
        y: 0.835,
        w: 0.06,
        h: 0.03,
        size: 0.032,
      },
      rows: [
        { name: 'price1', text: '15', x: 0.215, slot: 1, role: 'price' },
        { name: 'price2', text: '25', x: 0.441, slot: 2, role: 'price' },
        { name: 'price3', text: '35', x: 0.669, slot: 3, role: 'price' },
      ],
    },
  ],
};
