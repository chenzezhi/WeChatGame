'use strict';

/* ==================== 功能 ====================
 * 卡池 —— 刷新时能抽到的武器（一行一把，写武器名）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来；写 pool: true 的行就是可选之一。
 * 约定：只写 weapon（武器表里的 name）；图标 / 数量都去武器表查；加一把武器 = 这里加一行。
 * ==============================================*/

module.exports = {
  common: {
    name: 'pool*',
    pool: true,
  },

  rows: [
    { weapon: 'blade' },   // 旋刃
    { weapon: 'arrow' },   // 箭
    { weapon: 'axe' },     // 斧
    { weapon: 'spear' },   // 矛
    { weapon: 'staff' },   // 法杖
    { weapon: 'heart' },   // 补耐久
    { weapon: 'boost' },   // 加速
  ],
};
