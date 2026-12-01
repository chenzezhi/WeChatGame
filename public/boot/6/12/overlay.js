'use strict';

/* ==================== 功能 ====================
 * 第 6 步 12 覆盖层 —— 战斗失败时压暗整屏 + 一个「重新开始」按钮。
 *
 * 打开时命中区只剩这一个按钮（关掉再还回去），所以不会误点到商店。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var queue = require('../../../support/renderQueue.js');
var hitTest = require('../../../support/hitTest.js');
var screen = require('../../2/setCoordinateBase.js');
var play = require('../6/play.js');

var open = false;

// 按钮位置（屏幕比例）
var BTN = { x: 0.32, y: 0.58, w: 0.36, h: 0.09 };

function show() {
  if (open) return;
  open = true;

  hitTest.clear();
  hitTest.register({ rect: BTN, 名字: '菜单:重新开始', 点击: '点击菜单项', 拖动: '' });
}

function hide() {
  if (!open) return;
  open = false;
  if (play.rebuildHit) play.rebuildHit();
}

hooks.on('战斗失败', show);

hooks.on('点击菜单项', function (e) {
  if (!open) return;
  if (String(e.名字) !== '菜单:重新开始') return;

  hide();
  hooks.emit('重新开始', 0);
  if (play.reset) play.reset();
  console.log('[overlay] 重新开始');
});

function draw(c) {
  if (!open) return;

  var w = screen.screenW;
  var h = screen.screenH;
  var b = { x: BTN.x * w, y: BTN.y * h, w: BTN.w * w, h: BTN.h * h };

  c.save();

  c.fillStyle = 'rgba(0,0,0,0.62)';
  c.fillRect(0, 0, w, h);

  c.textAlign = 'center';
  c.textBaseline = 'middle';

  c.font = 'bold ' + Math.round(h * 0.05) + 'px sans-serif';
  c.fillStyle = '#ff9a8a';
  c.fillText('篝火灭了', w / 2, h * 0.40);

  c.font = Math.round(h * 0.022) + 'px sans-serif';
  c.fillStyle = '#e8d6bb';
  c.fillText('再打一次吧', w / 2, h * 0.47);

  c.fillStyle = 'rgba(240,178,74,0.9)';
  c.fillRect(b.x, b.y, b.w, b.h);

  c.font = 'bold ' + Math.round(b.h * 0.45) + 'px sans-serif';
  c.fillStyle = '#3a2a16';
  c.fillText('重新开始', b.x + b.w / 2, b.y + b.h / 2);

  c.restore();
}

queue.add({ 层: queue.LAYER.log + 2, draw: draw });

module.exports = {
  show: show,
  hide: hide,
  isOpen: function () { return open; },
};
