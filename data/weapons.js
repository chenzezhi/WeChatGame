'use strict';

/* ==================== 功能 ====================
 * 武器数值表 —— 每把武器 5 级（照旧项目 weapons.txt）。
 *
 * 怎么用：卡牌行写 weapon + level，开火时按这两个查这里的 damage / speed / gap…
 * 字段：name 武器名 / level 等级（1~5，用 * 自动补）/ icon 图标帧 / damage 每次命中扣血 /
 *       shots 一次打几发 / gap 两次发射间隔 ms / speed 弹速（每秒飞多少个屏宽）/ price 价格
 * 写法：一把武器一组；整组一样的（name / icon / gap / speed）写进 common，
 *       gap / speed 是一次函数就写算式（n = 这一组的第几行 = 等级）。
 * ==============================================*/

module.exports = {
  common: {
    weapon: true,
    level: '*',
  },

  groups: [
    // 箭
    {
      common: {
        name: 'arrow',
        level: '*',
        icon: 'prop_icon_124',
        gap: '=620 - 20 * n',
        speed: '=0.90 + 0.05 * n',
      },
      rows: [
        { damage: 10, shots: 1, price: 15 },
        { damage: 11, shots: 2, price: 30 },
        { damage: 13, shots: 4, price: 45 },
        { damage: 15, shots: 8, price: 60 },
        { damage: 18, shots: 16, price: 90 },
      ],
    },

    // 斧
    {
      common: {
        name: 'axe',
        level: '*',
        icon: 'prop_icon_245',
        gap: '=1040 - 40 * n',
        speed: '=0.60 + 0.05 * n',
      },
      rows: [
        { damage: 16, shots: 1, price: 20 },
        { damage: 18, shots: 2, price: 40 },
        { damage: 21, shots: 4, price: 60 },
        { damage: 24, shots: 8, price: 80 },
        { damage: 28, shots: 16, price: 120 },
      ],
    },

    // 矛
    {
      common: {
        name: 'spear',
        level: '*',
        icon: 'prop_icon_282',
        gap: '=440 - 20 * n',
        speed: '=1.25 + 0.05 * n',
      },
      rows: [
        { damage: 6, shots: 1, price: 18 },
        { damage: 7, shots: 2, price: 36 },
        { damage: 8, shots: 4, price: 54 },
        { damage: 9, shots: 8, price: 72 },
        { damage: 11, shots: 16, price: 108 },
      ],
    },

    // 法杖
    {
      common: {
        name: 'staff',
        level: '*',
        icon: 'prop_icon_294',
        gap: '=840 - 40 * n',
        speed: '=0.70 + 0.05 * n',
      },
      rows: [
        { damage: 12, shots: 1, price: 22 },
        { damage: 13, shots: 2, price: 44 },
        { damage: 15, shots: 4, price: 66 },
        { damage: 17, shots: 8, price: 88 },
        { damage: 20, shots: 16, price: 132 },
      ],
    },

    // 旋刃（弹速不是一次函数，逐行写）
    {
      common: {
        name: 'blade',
        level: '*',
        icon: 'prop_icon_281',
        gap: '=2100 - 100 * n',
      },
      rows: [
        { damage: 6, shots: 1, speed: 1.25, price: 70 },
        { damage: 8, shots: 2, speed: 1.20, price: 140 },
        { damage: 10, shots: 3, speed: 1.18, price: 220 },
        { damage: 13, shots: 4, speed: 1.13, price: 320 },
        { damage: 16, shots: 8, speed: 1.00, price: 460 },
      ],
    },

    // 补耐久（不打伤害）
    {
      common: { name: 'heart', level: '*', icon: 'prop_icon_141', gap: 0, speed: 0 },
      rows: [
        { damage: 0, shots: 0, price: 20 },
        { damage: 0, shots: 0, price: 40 },
        { damage: 0, shots: 0, price: 60 },
        { damage: 0, shots: 0, price: 80 },
        { damage: 0, shots: 0, price: 100 },
      ],
    },

    // 加速（不打伤害）
    {
      common: { name: 'boost', level: '*', icon: 'prop_icon_263', gap: 0, speed: 0 },
      rows: [
        { damage: 0, shots: 0, price: 20 },
        { damage: 0, shots: 0, price: 40 },
        { damage: 0, shots: 0, price: 60 },
        { damage: 0, shots: 0, price: 80 },
        { damage: 0, shots: 0, price: 100 },
      ],
    },
  ],
};
