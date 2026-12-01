'use strict';

/* ==================== 功能 ====================
 * 第 6 步 10 HUD —— 波次显示 + 速度按钮（1× / 2× / 4×）。
 *
 * 旧项目里 speed.js 管时间倍率，这里用同一套规则：倍率写给主循环，乘在 dt 上。
 * ==============================================*/

/* ==================== 约定 ====================
 * 只改 runtime 的两个键：'时间倍率'（主循环读）、文字对象上的 文字
 * 倍率循环 1 → 2 → 4 → 1
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var tick = require('../../../support/tick.js');
var battle = require('../7/wave.js');   // 别叫 wave：会和 battle.wave() 撞名字，检查器会误报

var SPEEDS = [1, 2, 4];

var scene = runtime.get('scene') || {};
var objects = scene.objects || {};

var speedLabel = objects['速度按钮'] || null;
var waveLabel = objects['波次文字'] || null;

var index = 0;

function applySpeed() {
  var mul = SPEEDS[index];

  runtime.set('时间倍率', mul);

  if (speedLabel) speedLabel['文字'] = mul + '×';
}

// 点一下换一档
hooks.on('点击速度', function () {
  index = (index + 1) % SPEEDS.length;
  applySpeed();
  console.log('[hud] 速度 ' + SPEEDS[index] + '×');
});

// 每帧同步波次文字（比事件便宜：波次变化没有专门事件）
tick.on(function () {
  if (!waveLabel) return;

  var n = battle.wave();
  var text = n > 0 ? '第 ' + n + ' 波' : '准备';
  if (waveLabel['文字'] !== text) waveLabel['文字'] = text;
});

applySpeed();

console.log('[hud] 速度按钮就绪，波次显示 ' + (waveLabel ? '有' : '没有'));
