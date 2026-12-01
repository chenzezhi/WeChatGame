'use strict';

/* ==================== 功能 ====================
 * 第 6 步 13 声音 —— 按事件播短音效，带最小间隔限流（旧项目 config/sound.js 的清单）。
 *
 * 素材放在 public/assets/music/ 里，名字和 config/sound.js 一致就自动生效；
 * 少了哪个就安静跳过，不报错。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var SOUND = require('../../../../config/sound.js');

var assets = runtime.get('assets') || {};
var lastAt = {};

// 播一个
// name - config/sound.js 里的键，也是素材名
function play(name) {
  var cfg = SOUND[name];
  if (!cfg) return;

  var a = assets[name];
  if (!a || !a.audio) return;

  var now = Date.now();
  var gap = Number(cfg.gapMs) || 0;

  if (lastAt[name] && now - lastAt[name] < gap) return;
  lastAt[name] = now;

  try {
    a.audio.stop();
    a.audio.play();
  } catch (e) {
    // 音频对象状态不对就跳过这一声
  }
}

// ── 事件 → 声音
hooks.on('到达格子', function () { play('step'); });
hooks.on('发射', function () { play('shoot'); });
hooks.on('命中', function () { play('hit'); });
hooks.on('击杀', function () { play('kill'); });
hooks.on('篝火被击', function () { play('campHit'); });
hooks.on('买下', function () { play('place'); });
hooks.on('银币变化', function () { play('coin'); });
hooks.on('战斗失败', function () { play('lose'); });

console.log('[sound] 音效清单 ' + Object.keys(SOUND).length + ' 条');

module.exports = { play: play };
