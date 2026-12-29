'use strict';

/* ==================== 功能 ====================
 * 波次数据 —— 第几波：来几只、间隔多久、什么怪。
 *
 * 怎么用：点开始战斗后开第 1 波；清波以后开下一波（下一步再接）。
 * 字段：wave 第几波（从 1 开始）/ count 数量 / gap 每只之间毫秒 / monster 怪的名字
 * 约定：没写 gap 就用 common 里的默认值。
 * ==============================================*/

module.exports = {
  common: {
    gap: 1400,
  },

  rows: [
    { wave: 1, count: 3, monster: 'slime' },
    { wave: 2, count: 4, gap: 1200, monster: 'slime' },
    { wave: 3, count: 4, gap: 1000, monster: 'bat' },
    { wave: 4, count: 6, gap: 900, monster: 'slime' },
  ],
};
