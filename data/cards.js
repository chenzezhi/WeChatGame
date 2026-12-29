'use strict';

/* ==================== 功能 ====================
 * 卡位数据 —— 三张卡（底座 + 武器图标 + 数量角标）+ 银币图标 + 价格。
 *
 * 卡牌行只写 weapon + level：图标（icon）、底座颜色、角标文字（×这一级的 shots）
 * 都由 6/3/parts/cardStats.js 去武器表 / cardBase 表查出来补上，卡位里不重复写。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来（公共字段由 expandCommon 展开）。
 * 写法：common 全局 → shared 按名字匹配 → 组 → 行；后者覆盖前者。
 *       name 里的 * 按这一组第几行补序号（card* → card1 / card2 / card3）。
 *       值以 = 开头是算式：n 行号 / self 本行 / prev 上一行 / slot 同 slot 的卡牌行。
 * 约定：键名一律英文。
 * ==============================================*/

module.exports = {
  common: {
    color: '#ffffff',
    dx: 0,
    dy: 0.02,
    slot: '*',
    layer: 20,
    part: 'shop',
  },

  // 底座和图标共用这一套（名字匹配上的行才吃）
  shared: [
    {
      match: ['base*', 'card*'],
      common: {
        image: 'public/assets/合图/武器和格子底座.png',
        frames: 'prop',
        y: 0.75,
        w: 0.21,
        drag: true,
        x: '=0.138 + (n - 1) * (self.w + 0.04)',
      },
    },
  ],

  groups: [
    // 三个卡牌底座（在图标下面，先画；颜色按等级来，由 cardStats 补，见 data/cardBase.js）
    {
      common: {
        name: 'base*',
        role: 'base',
      },
      rows: [{}, {}, {}],
    },

    // 三张卡牌的武器图标
    {
      common: {
        name: 'card*',
        role: 'icon',
      },
      rows: [
        { weapon: 'blade', level: 1 },
        { weapon: 'arrow', level: 1 },
        { weapon: 'axe', level: 1 },
      ],
    },

    // 三个数量角标（卡牌右下角：文字 = 这一级武器表里的 shots，由 cardStats 补）
    {
      common: {
        name: 'count*',
        role: 'count',
        y: 0.82,
        size: 0.055,
        drag: true,
        x: '=slot.x + 0.15',
      },
      rows: [{}, {}, {}],
    },

    // 三个银币图标（贴在价格数字左边）
    {
      common: {
        name: 'coin*',
        image: 'public/assets/银币.png',
        y: 0.845,
        w: 0.06,
        x: '=slot.x + 0.045',
      },
      rows: [{}, {}, {}],
    },

    // 三个价格数字（在银币图标右边）
    {
      common: {
        name: 'price*',
        y: 0.848,
        size: 0.05,
        role: 'price',
        x: '=slot.x + 0.12',
      },
      rows: [
        { text: '15' },
        { text: '25' },
        { text: '35' },
      ],
    },
  ],
};
