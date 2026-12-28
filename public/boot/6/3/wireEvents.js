'use strict';

/* ==================== 功能 ====================
 * 接线器 —— 读接线表，把"某事件发生了"接到"做哪件事"上。
 *
 * 怎么用：wireEvents.wire(rules, { assets: assets, actions: { grab: …, … } });
 * 约定：只认识事件名和动作名；不认识人物、怪物、音效。
 *       动作有两处来源：内置的 DO（play），和调用方传进来的 actions（会盖内置）。
 *       动作的制造函数签名：(rule, ctx) → 收到事件时跑的函数（参数是事件带的那个对象）。
 * ==============================================*/

var hooks = require('../../../support/hooks.js');
var playAudio = require('../../../support/playAudio.js');
var soundMixer = require('../../../support/soundMixer.js');

// 动作 play：把 sound 指定的音频播一次
// rule - 接线表的一行（sound 素材名、minGap 可选）
// ctx  - { assets, actions }
function makePlay(rule, ctx) {
  var asset = ctx.assets[rule.sound];
  if (!asset) throw new Error('[wire] sound not loaded: ' + rule.sound);

  return function () {
    playAudio.play(asset, rule.minGap);
  };
}

// 动作 sound：音效名从事件参数来（参数是名字字符串，或 { name, loop, volume }）
// rule - 接线表那一行（这里不用）
function makeSound(rule) {
  return function (arg) {
    var name = typeof arg === 'string' ? arg : (arg && arg.name);
    var opt = (arg && typeof arg === 'object') ? arg : null;

    soundMixer.play(name, opt);
  };
}

// 内置动作名 → 制造函数
var DO = {
  play: makePlay,
  sound: makeSound,
};

// 把一张接线表挂到事件上
// rules - 接线表的行；要写 on 和 do
// ctx   - { assets, actions }：assets 给内置动作取素材，actions 是调用方加的动作表
function wire(rules, ctx) {
  var extra = (ctx && ctx.actions) || {};
  var n = 0;

  for (var i = 0; i < rules.length; i++) {
    var rule = rules[i];
    var make = extra[rule.do] || DO[rule.do];

    if (!make) throw new Error('[wire] unknown action: ' + rule.do);

    hooks.on(rule.on, make(rule, ctx));
    n++;
  }

  console.log('[wire] ' + n + ' rule(s)');
}

module.exports = {
  wire: wire,
};
