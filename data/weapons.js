'use strict';

/* ==================== 功能 ====================
 * 武器数值表 —— 每把武器每一级的数值（照旧项目 weapons.txt）。
 *
 * 怎么用：卡牌行写 weapon + level，开火时按这两个查这里的 damage / speed / gap…
 * 字段：name 武器名 / level 等级（1~5）/ icon 图标帧 / damage 每次命中扣血 /
 *       shots 一次打几发 / gap 两次发射间隔 ms / speed 弹速（每秒飞多少个屏宽）/ price 价格
 * 约定：键名一律英文；同一把武器 5 行，只有 level 与数值不同。
 * ==============================================*/

module.exports = {
  common: {
    weapon: true,
  },

  rows: [
    { name: 'arrow', level: 1, icon: 'prop_icon_124', damage: 10, shots: 1, gap: 600, speed: 0.95, price: 15 },
    { name: 'arrow', level: 2, icon: 'prop_icon_124', damage: 11, shots: 2, gap: 580, speed: 1.00, price: 30 },
    { name: 'arrow', level: 3, icon: 'prop_icon_124', damage: 13, shots: 4, gap: 560, speed: 1.05, price: 45 },
    { name: 'arrow', level: 4, icon: 'prop_icon_124', damage: 15, shots: 8, gap: 540, speed: 1.10, price: 60 },
    { name: 'arrow', level: 5, icon: 'prop_icon_124', damage: 18, shots: 16, gap: 520, speed: 1.15, price: 90 },
    { name: 'axe', level: 1, icon: 'prop_icon_245', damage: 16, shots: 1, gap: 1000, speed: 0.65, price: 20 },
    { name: 'axe', level: 2, icon: 'prop_icon_245', damage: 18, shots: 2, gap: 960, speed: 0.70, price: 40 },
    { name: 'axe', level: 3, icon: 'prop_icon_245', damage: 21, shots: 4, gap: 920, speed: 0.75, price: 60 },
    { name: 'axe', level: 4, icon: 'prop_icon_245', damage: 24, shots: 8, gap: 880, speed: 0.80, price: 80 },
    { name: 'axe', level: 5, icon: 'prop_icon_245', damage: 28, shots: 16, gap: 840, speed: 0.85, price: 120 },
    { name: 'spear', level: 1, icon: 'prop_icon_282', damage: 6, shots: 1, gap: 420, speed: 1.30, price: 18 },
    { name: 'spear', level: 2, icon: 'prop_icon_282', damage: 7, shots: 2, gap: 400, speed: 1.35, price: 36 },
    { name: 'spear', level: 3, icon: 'prop_icon_282', damage: 8, shots: 4, gap: 380, speed: 1.40, price: 54 },
    { name: 'spear', level: 4, icon: 'prop_icon_282', damage: 9, shots: 8, gap: 360, speed: 1.45, price: 72 },
    { name: 'spear', level: 5, icon: 'prop_icon_282', damage: 11, shots: 16, gap: 340, speed: 1.50, price: 108 },
    { name: 'staff', level: 1, icon: 'prop_icon_294', damage: 12, shots: 1, gap: 800, speed: 0.75, price: 22 },
    { name: 'staff', level: 2, icon: 'prop_icon_294', damage: 13, shots: 2, gap: 760, speed: 0.80, price: 44 },
    { name: 'staff', level: 3, icon: 'prop_icon_294', damage: 15, shots: 4, gap: 720, speed: 0.85, price: 66 },
    { name: 'staff', level: 4, icon: 'prop_icon_294', damage: 17, shots: 8, gap: 680, speed: 0.90, price: 88 },
    { name: 'staff', level: 5, icon: 'prop_icon_294', damage: 20, shots: 16, gap: 640, speed: 0.95, price: 132 },
    { name: 'blade', level: 1, icon: 'prop_icon_281', damage: 6, shots: 1, gap: 2000, speed: 1.25, price: 70 },
    { name: 'blade', level: 2, icon: 'prop_icon_281', damage: 8, shots: 2, gap: 1900, speed: 1.20, price: 140 },
    { name: 'blade', level: 3, icon: 'prop_icon_281', damage: 10, shots: 3, gap: 1800, speed: 1.18, price: 220 },
    { name: 'blade', level: 4, icon: 'prop_icon_281', damage: 13, shots: 4, gap: 1700, speed: 1.13, price: 320 },
    { name: 'blade', level: 5, icon: 'prop_icon_281', damage: 16, shots: 8, gap: 1600, speed: 1.00, price: 460 },
    { name: 'heart', level: 1, icon: 'prop_icon_141', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 20 },
    { name: 'heart', level: 2, icon: 'prop_icon_141', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 40 },
    { name: 'heart', level: 3, icon: 'prop_icon_141', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 60 },
    { name: 'heart', level: 4, icon: 'prop_icon_141', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 80 },
    { name: 'heart', level: 5, icon: 'prop_icon_141', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 100 },
    { name: 'boost', level: 1, icon: 'prop_icon_263', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 20 },
    { name: 'boost', level: 2, icon: 'prop_icon_263', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 40 },
    { name: 'boost', level: 3, icon: 'prop_icon_263', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 60 },
    { name: 'boost', level: 4, icon: 'prop_icon_263', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 80 },
    { name: 'boost', level: 5, icon: 'prop_icon_263', damage: 0, shots: 0, gap: 0, speed: 0.00, price: 100 },
  ],
};
