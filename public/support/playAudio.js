'use strict';

/* ==================== 功能 ====================
 * 声音出口 —— 素材 → 播一次。
 *
 * 怎么用：var playAudio = require('./playAudio.js');
 *         playAudio.play(assets.step);            → 播一次
 *         playAudio.play(assets.step, 80);        → 两次至少隔 80ms，太密就跳过
 * 约定：不认识是谁的声音、为什么要播；只管播。
 *       限流按素材各记各的：上一次播的时间写在素材对象上。
 * ==============================================*/

// 播一次
// asset  - { audio }
// minGap - 可选，两次播放之间的最小间隔，毫秒；不写或 0 表示不限
// 返回 true 播了 / false 被限流跳过
function play(asset, minGap) {
  if (!asset || !asset.audio) {
    console.error('[playAudio] no audio asset');
    return false;
  }

  var now = Date.now();

  if (minGap > 0 && asset.lastPlay && now - asset.lastPlay < minGap) return false;

  asset.lastPlay = now;

  asset.audio.stop();
  asset.audio.play();

  return true;
}

module.exports = {
  play: play,
};
