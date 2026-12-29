'use strict';

/* ==================== 功能 ====================
 * 篝火数据 —— 石砌底座 + 火焰（帧序列循环）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来。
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
