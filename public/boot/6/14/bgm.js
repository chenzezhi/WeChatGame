'use strict';

/* ==================== 功能 ====================
 * 第 6 步 14 背景音乐 —— 一条循环 BGM，音量跟着菜单里的"音乐"滑条走。
 *
 * 忘了也没关系：素材不在就当没有，不报错。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var BGM = require('../../../../config/bgm.js');

var assets = runtime.get('assets') || {};
var music = BGM.volume || 0.45;
var ctx = null;

function apply() {
  if (!ctx) return;
  try {
    ctx.volume = Math.max(0, Math.min(1, music));
  } catch (e) {}
}

function start() {
  var a = assets[BGM.name];
  if (!a || !a.audio) {
    console.log('[bgm] 没有素材 ' + BGM.name + '，跳过');
    return;
  }

  ctx = a.audio;

  try {
    ctx.loop = BGM.mode !== 'order';
    ctx.volume = music;
    ctx.play();
  } catch (e) {
    console.log('[bgm] 播放失败：' + ((e && e.message) || e));
  }
}

// 菜单的"音乐"滑条发这个事件
hooks.on('音量:音乐', function (v) {
  music = Number(v);
  if (!isFinite(music)) return;
  apply();
});

start();

console.log('[bgm] ' + BGM.name + ' 音量 ' + music);

module.exports = { apply: apply };
