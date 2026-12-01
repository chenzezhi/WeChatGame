'use strict';

/* ==================== 功能 ====================
 * 音效清单 —— 名字 = 素材名 = public/assets/music 下的文件名。
 *
 * 照抄旧项目 test/public/config/sound.js 的 8 条（file 换成 public/ 路径）。
 * 素材没拷进来之前不会有声音，也不会报错。
 * ==============================================*/

module.exports = {
  step: { file: 'public/assets/music/走路音效.mp3', volume: 0.5, gapMs: 0 },
  shoot: { file: 'public/assets/music/弓箭发射.mp3', volume: 0.5, gapMs: 60 },
  hit: { file: 'public/assets/music/子弹击中.mp3', volume: 0.45, gapMs: 50 },
  kill: { file: 'public/assets/music/怪物阵亡.mp3', volume: 0.6, gapMs: 40 },
  campHit: { file: 'public/assets/music/怪物攻击篝火.mp3', volume: 0.55, gapMs: 120 },
  coin: { file: 'public/assets/music/银币增加.mp3', volume: 0.5, gapMs: 50 },
  lose: { file: 'public/assets/music/游戏失败.mp3', volume: 0.7, gapMs: 0 },
  place: { file: 'public/assets/music/卡牌放到格子.mp3', volume: 0.5, gapMs: 0 },
};
