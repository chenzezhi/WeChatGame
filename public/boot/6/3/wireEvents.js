'use strict';

/* ==================== 功能 ====================
 * 接线器 —— 读接线表，把"某事件发生了"接到"做哪件事"上。
 *
 * 怎么用：wireEvents.wire(rules, assets); rules 是接线表的行 [{ on, do, ... }]。
 * 约定：只认识事件名和动作名；不认识人物、怪物、音效。
 *       加一种动作 = 在 DO 里加一个制造函数，返回"收到事件时干什么"。
 * ==============================================*/

var hooks = require('../../../support/hooks.js');
var playAudio = require('../../../support/playAudio.js');

// 动作 play：把 sound 指定的音频播一次
// rule - 接线表的一行（sound 素材名、minGap 可选）
// assets - 素材仓库（名字 → 素材）
// 返回 收到事件时要跑的函式
function makePlay(rule, assets) {
  var asset = assets[rule.sound];
  if (!asset) throw new Error('[wire] sound not loaded: ' + rule.sound);

  return function () {
    playAudio.play(asset, rule.minGap);
  };
}

// 动作名 → 制造函数
var DO = {
  play: makePlay,
};

// 把一张接线表挂到事件上
// rules  - 接线表的行；跳过没写 on / do 的行
// assets - 素材仓库
function wire(rules, assets) {
  for (var i = 0; i < rules.length; i++) {
    var rule = rules[i];
    var make = DO[rule.do];

    if (!make) throw new Error('[wire] unknown action: ' + rule.do);

    hooks.on(rule.on, make(rule, assets));
  }

  console.log('[wire] ' + rules.length + ' rule(s)');
}

module.exports = {
  wire: wire,
};
