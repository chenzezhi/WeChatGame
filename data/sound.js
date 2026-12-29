'use strict';

/* ==================== 功能 ====================
 * 声音素材 —— 素材名 → 音频文件。别处只写名字，不写路径。
 *
 * 怎么用：public/boot/6/1/readData.js 读进来；6/2 按 audio 字段加载。
 *         播的时候 hooks.emit('sound.play', '名字')。
 * 约定：键名一律英文；文件名照旧项目。
 * ==============================================*/

module.exports = [
  { name: 'step',  audio: 'public/assets/music/walk.mp3' },          // 人物走路
  { name: 'place', audio: 'public/assets/music/卡牌放到格子.mp3' },   // 卡落到格子
  { name: 'shoot', audio: 'public/assets/music/弓箭发射.mp3' },      // 武器发射
  { name: 'hit',   audio: 'public/assets/music/子弹击中.mp3' },      // 子弹命中
  { name: 'kill',  audio: 'public/assets/music/怪物阵亡.mp3' },      // 怪物死亡
  { name: 'hurt',  audio: 'public/assets/music/怪物攻击篝火.mp3' },   // 怪物打到篝火
  { name: 'coin',  audio: 'public/assets/music/银币增加.mp3' },      // 银币增加
  { name: 'fail',  audio: 'public/assets/music/游戏失败.mp3' },      // 游戏失败
];
