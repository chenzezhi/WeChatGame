'use strict';

/* ==================== 功能 ====================
 * 篝火数据 —— 底座（几层叠在同一位置）+ 火焰（帧序列循环）。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来。
 * 写法：底座是一个组里的多行，位置大小写一次（同一 common），只换素材；
 *       anim + fps  帧名模板（火* + 数量）和每秒几帧。
 * 约定：图层 board（棋盘之上、人物之下）；键名一律英文。
 * ==============================================*/

module.exports = {
  common: {
    layer: 'board',
  },

  groups: [
    // 篝火底座：石砌火盆 + 石圈，两层叠在同一位置（压在火焰下面，先画）
    {
      common: {
        name: 'fireBase*',
        x: 0.345,
        y: 0.405,
        w: 0.31,
      },
      rows: [
        {
          image: 'public/assets/合图/游戏地图素材包1.png',
          frames: 'scene',
          frame: 'unFire',
        },
        {
          image: 'public/assets/篝火精灵图.png',
          frames: 'fire',
          frame: '石圈',
        },
        // 想要更多的底座件就往上面加：frame: '火球' / '火苗'（同一位置、同一大小）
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
          anim: { frame: '火*', count: 14 },
          fps: 8,
        },
      ],
    },
  ],
};
