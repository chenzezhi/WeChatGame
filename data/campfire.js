'use strict';

/* ==================== 功能 ====================
 * 篝火数据 —— 石砌火盆 + 火焰（帧序列循环）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来。
 * 字段：anim + fps  帧名模板（火* + 数量）和每秒几帧；不写 anim 就是静止的一帧
 * 约定：图层 board（棋盘之上、人物之下）；键名一律英文。
 * ==============================================*/

module.exports = {
  common: {
    layer: 'board',
  },

  groups: [
    // 石砌火盆（压在火焰下面，先画）
    {
      rows: [
        {
          name: 'fireBase',
          image: 'public/assets/合图/游戏地图素材包1.png',
          frames: 'scene',
          frame: 'unFire',
          x: 0.345,
          y: 0.405,
          w: 0.31,
        },
      ],
    },

    // 火焰：帧序列循环
    {
      rows: [
        {
          name: 'fire',
          image: 'public/assets/篝火精灵图.png',
          frames: 'fire',
          x: 0.37,
          y: 0.37,
          w: 0.26,
          anim: { frame: '火*', count: 12 },
          fps: 8,
        },
      ],
    },
  ],
};
