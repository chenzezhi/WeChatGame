'use strict';

/* ==================== 功能 ====================
 * 卡位数据 —— 三张卡牌（武器图标）+ 三个价格。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来（公共字段由 expandCommon 展开）。
 * 写法：一份数据里放多组；每组 common 写公共字段，rows 只写不一样的那几个键。
 * 约定：键名一律英文。
 * ==============================================*/

module.exports = [
  // 三张卡牌
  {
    common: {
      image: 'public/assets/合图/武器和格子底座.png',
      frames: 'prop',
      y: 0.74,
      w: 0.19,
    },
    rows: [
      { name: 'card1', x: 0.138, frame: 'prop_icon_281' },
      { name: 'card2', x: 0.364, frame: 'prop_icon_252' },
      { name: 'card3', x: 0.592, frame: 'prop_icon_132' },
    ],
  },

  // 三个价格
  {
    common: {
      y: 0.835,
      w: 0.10,
      h: 0.03,
      size: 0.032,
      color: '#ffffff',
    },
    rows: [
      { name: 'price1', text: '15', x: 0.183 },
      { name: 'price2', text: '25', x: 0.409 },
      { name: 'price3', text: '35', x: 0.637 },
    ],
  },
];
