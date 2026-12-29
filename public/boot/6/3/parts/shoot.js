'use strict';

/* ==================== 功能 ====================
 * 开火 —— 人物到格：那格有武器就打一发追最近的怪；命中扣血、死了掉银币。
 *
 * 怎么用：shoot.fire(格子编号);   （接线表里 player.arrive 接到这里）
 * 约定：伤害 / 弹速 / 发数 / 发间隔从武器表查（卡上带的 weapon + level）；
 *       一次打 shots 发：第一发立刻，后面每 shotGap 毫秒一发；
 *       子弹每帧朝目标怪当前位置飞（怪死了子弹就消失）；没怪就不打。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var hooks = require('../../../../support/hooks.js');
var moveTo = require('../../../../support/moveTo.js');
var ratioToPx = require('../../../../support/ratioToPx.js');
var rowUtil = require('./rowUtil.js');
var drawItems = require('./drawItems.js');
var cardStats = require('./cardStats.js');

// 子弹模板行（bullet: true 那行）
function bulletRow() {
  for (var i = 0; i < state.rows.length; i++) {
    if (state.rows[i].bullet) return state.rows[i];
  }

  throw new Error('[shoot] no bullet row');
}

// 离 from 最近的一只活怪
function nearest(from) {
  var best = null;
  var bestD = Infinity;

  for (var i = 0; i < state.monsters.length; i++) {
    var m = state.monsters[i];
    if (m.dead) continue;

    var dx = m.x - from.x;
    var dy = m.y - from.y;
    var d = dx * dx + dy * dy;

    if (d < bestD) { bestD = d; best = m; }
  }

  return best;
}

// 命中：扣血 → 血空就死（移出画面、播两声、加银币）
function hit(m, damage) {
  m.hp -= damage;
  hooks.emit('sound.play', 'hit');

  if (m.hp > 0) return;

  m.dead = true;
  queue.remove(m.item);
  hooks.emit('sound.play', 'kill');

  var wallet = rowUtil.roleRow('wallet');
  wallet.text = String(Number(wallet.text) + m.coin);
  hooks.emit('sound.play', 'coin');

  console.log('[scene] monster dead, wallet ' + wallet.text);
}

// 发一发：找最近的活怪 → 造子弹 → 每帧朝它飞，到了就结算
// w - 武器行；from - 从哪打出去（像素）
function launch(w, from) {
  var target = nearest(from);
  if (!target) return;                      // 没怪就不打

  var b = bulletRow();
  var asset = rowUtil.assetOf(b);
  var f = asset.frames[b.frame || 'default'];
  var bw = Math.round(ratioToPx.px(b.imgW, 'x'));
  var bh = Math.round(bw * f.h / f.w);

  var rect = { x: Math.round(from.x - bw / 2), y: Math.round(from.y - bh / 2), w: bw, h: bh };
  var item = queue.add({
    layer: rowUtil.layerOf(b, queue.LAYER.card),
    draw: drawItems.wrapZoom({ part: 'field' }, drawItems.makeSingleDraw(asset, b, rect)),
  });

  hooks.emit('sound.play', 'shoot');

  var pos = { x: from.x, y: from.y };
  var gone = false;
  var speedPx = ratioToPx.px(w.speed, 'x');   // 每秒飞多少个屏宽 → 像素

  state.walkers.push({
    update: function (dt) {
      if (gone) return;

      // 目标死了：子弹消失
      if (target.dead) {
        gone = true;
        queue.remove(item);
        return;
      }

      var next = moveTo.step(pos, { x: target.x, y: target.y }, speedPx * dt / 1000);

      pos.x = next.x;
      pos.y = next.y;
      rect.x = Math.round(pos.x - rect.w / 2);
      rect.y = Math.round(pos.y - rect.h / 2);

      if (next.arrived) {
        gone = true;
        queue.remove(item);
        hit(target, w.damage);
      }
    },
  });
}

// 开火：格子编号（1 开始）
function fire(cellNo) {
  var cell = state.cells[cellNo - 1];
  if (!cell) return;

  var card = state.placed[cellNo - 1];
  if (!card) return;                        // 那格没武器

  var w = cardStats.weaponRow(card.weapon, card.level);
  if (!w.shots) return;                     // 一次打 0 发（补耐久 / 加速）就不发

  if (w.shotGap === undefined) {
    throw new Error('[shoot] ' + w.name + ' lv' + w.level + ' missing shotGap');
  }

  var from = { x: cell.rect.x + cell.rect.w / 2, y: cell.rect.y + cell.rect.h / 2 };

  // 连发：第一发立刻，后面每 shotGap 毫秒一发
  var left = w.shots;
  var wait = 0;
  var done = false;

  state.walkers.push({
    update: function (dt) {
      if (done) return;

      wait -= dt;

      while (left > 0 && wait <= 0) {
        left--;
        wait += w.shotGap;
        launch(w, from);
      }

      if (left === 0) done = true;
    },
  });
}

module.exports = {
  fire: fire,
};
