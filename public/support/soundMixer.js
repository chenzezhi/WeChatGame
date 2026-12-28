'use strict';

/* ==================== 功能 ====================
 * 音效管理器 —— 名字 → 播；管循环、音量、限流。
 *
 * 怎么用：soundMixer.use(assets); soundMixer.play('place');
 *         soundMixer.play('bgm', { loop: true, volume: 0.5 });
 * 约定：名字就是 data/sound.js 里的 name；找不到直接报错，不静默。
 *       只认名字和播放选项，不知道谁在播、为什么播。
 * ==============================================*/

var playAudio = require('./playAudio.js');

var pool = {};   // 名字 → 素材

// 挂上素材仓库（runtime 的 assets）
// assets - { 名字: { audio } }
function use(assets) {
  pool = assets || {};
}

// 播一个音效
// name - 素材名
// opt  - 可选 { loop: 是否循环, volume: 0~1, minGap: 最小间隔 ms }
// 返回 true 播了 / false 被限流跳过
function play(name, opt) {
  var asset = pool[name];
  if (!asset || !asset.audio) throw new Error('[sound] no such sound: ' + name);

  if (opt && opt.loop !== undefined) asset.audio.loop = !!opt.loop;
  if (opt && opt.volume !== undefined) asset.audio.volume = opt.volume;

  return playAudio.play(asset, opt && opt.minGap);
}

module.exports = {
  use: use,
  play: play,
};
