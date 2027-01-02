'use strict';

/* ==================== 功能 ====================
 * 篝火数据 —— 石砌底座 + 火焰（帧序列循环）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来；campfireRule 那一行是数值（role: campfireRule）；
 *       lifeText 是耐久数字（role: life），开局由代码填成 campfireRule.hp。
 * 写法：grid 是网格切图（col × row，帧名用 name 模板里的 * 换 1..N，像素按图自己算）
 *       anim + fps 是帧动画（帧名模板 + 数量 + 每秒几帧）
 * 约定：图层 board（棋盘之上、人物之下）；键名一律英文。
 * ==============================================*/

module.exports = {
  common: {
    layer: 35,
    part: 'field',
  },

  groups: [
    // 篝火规则：耐久 / 受击半径（不画东西，给代码查；扣血节奏在 data/monsters.js 每只怪自己身上）
    {
      rows: [
        {
          name: 'campfireRule',
          role: 'campfireRule',
          hp: 100,          // 开局耐久
          hitRadius: 0.45,  // 受击半径 = 格子宽 × 这个数
        },
      ],
    },

    // 石砌底座（压在火焰下面，先画）
    {
      rows: [
        {
          name: 'fireBase',
          role: 'target',
          image: 'public/assets/合图/游戏地图素材包1.png',
          frames: 'scene',
          frame: 'unFire',
          x: 0.35,
          y: 0.44,
          w: 0.3,
        },
      ],
    },

    // 篝火耐久：爱心图标 + 数字（跟着战场一起缩放；数字不写死，开局由 campfireRule.hp 填）
    {
      rows: [
        { name: 'lifeIcon', image: 'public/assets/生命值.png', x: 0.525, y: 0.458, w: 0.055 },
        { name: 'lifeText', text: '', role: 'life', x: 0.59, y: 0.462, size: 0.05, color: '#ffffff' },
      ],
    },

    // 火焰：火精灵图竖排 8 帧，网格切
    {
      rows: [
        {
          name: 'fire',
          image: 'public/assets/火精灵图.png',
          grid: { col: 1, row: 8, name: '火*' },
          x: 0.36,
          y: 0.35,
          w: 0.29,
          rotate: -90,        // 火精灵图是横着的，逆时针转 90° 立起来
          fps: 8,
        },
      ],
    },
  ],
};
