'use strict';

/* ==================== 功能 ====================
 * 声音素材 —— 素材名 → 音频文件。别处只写名字，不写路径。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来；6/2 按 audio 字段加载。
 * 字段：name 素材名（事件、wire 表里都用这个名字）/ audio 音频路径
 * 约定：键名一律英文。
 * ==============================================*/

module.exports = [
  {
    name: 'step',
    audio: 'public/assets/music/walk.mp3',
  },
  {
    name: 'place',
    audio: 'public/assets/music/卡牌放到格子.mp3',
  },
];
