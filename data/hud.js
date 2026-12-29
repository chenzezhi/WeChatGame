'use strict';

/* ==================== 功能 ====================
 * HUD 数据 —— 屏幕左上角的银币：图标 + 余额数字。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来（公共字段由 expandCommon 展开）。
 * 字段：image 图标 / text 数字 / x y w h 区域 / size 字号 / color 颜色
 * 约定：键名一律英文。
 * ==============================================*/

module.exports = {
  common: {
    dx: 0,
    dy: 0,
  },

  groups: [
    // 银币图标（比价格旁边那个大一号）
    {
      common: {
        image: 'public/assets/银币.png',
        x: 0.035,
        y: 0.035,
        w: 0.08,
      },
      rows: [
        { name: 'walletCoin' },
      ],
    },

    // 余额数字（在图标右边）
    {
      common: {
        x: 0.13,
        y: 0.038,
        size: 0.06,
        color: '#ffffff',
      },
      rows: [
        { name: 'walletText', text: '100', role: 'wallet' },
      ],
    },

    // 波次文字（顶部正中；文字是左上角坐标，x 要自己估半个字宽）
    {
      common: {
        y: 0.03,
        size: 0.05,
        color: '#ffffff',
      },
      rows: [
        { name: 'waveText', text: '准备', x: 0.44, role: 'wave' },
      ],
    },

    // 拖动时屏幕正上方那行武器属性（平时是空的，由 parts/dragInfo.js 填）
    {
      common: {
        y: 0.12,
        size: 0.045,
        color: '#ffffff',
      },
      rows: [
        { name: 'dragInfo', text: '', role: 'dragInfo', x: 0.2 },
      ],
    },
  ],
};
