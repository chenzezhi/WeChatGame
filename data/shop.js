'use strict';

/* ==================== 功能 ====================
 * 商店数据 —— 面板、标题、刷新按钮（按钮图 + 字 + 银币图标 + 价格）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来，公共字段由 expandCommon 展开。
 * 写法：写了 tap 的行能点，tap 的值 = 点它发出去的事件名。
 * 约定：键名一律英文。
 * ==============================================*/

module.exports = {
  common: {
    color: '#ffffff',
    dx: 0,
    dy: -0.05,
    layer: 'ui',
  },

  groups: [
    // 面板
    {
      common: {
        name: 'shopBox',
        image: 'public/assets/shopBg.png',
      },
      rows: [
        { x: -0.05, y: 0.68, w: 1.1 },
      ],
    },

    // 「商店」标题
    {
      common: {
        name: 'shopTitle',
        text: '商店',
      },
      rows: [
        { x: 0.43, y: 0.685, w: 0.25, h: 0.045, size: 0.060 },
      ],
    },

    // 刷新按钮的图（点击区域就是它）
    {
      common: {
        image: 'public/assets/合图/gameMap.png',
        frames: 'map',
        tap: 'shop.refresh',
      },
      rows: [
        { name: 'refreshBtn', x: 0.039, y: 0.900, w: 0.359, h: 0.085, frame: 'brn_refresh_m3' },
      ],
    },

    // 按钮上的「刷新」两个字
    {
      rows: [
        { name: 'refreshLabel', text: '刷新', x: 0.061, y: 0.918, w: 0.144, h: 0.046, size: 0.045 },
      ],
    },

    // 按钮上的银币图标
    {
      rows: [
        { name: 'refreshCoin', image: 'public/assets/银币.png', x: 0.240, y: 0.923, w: 0.057 },
      ],
    },

    // 按钮上的价格（点了 +1，标 role 好找）
    {
      rows: [
        { name: 'refreshPrice', text: '15', role: 'refreshPrice', x: 0.305, y: 0.918, w: 0.079, h: 0.046, size: 0.045 },
      ],
    },
  ],
};
