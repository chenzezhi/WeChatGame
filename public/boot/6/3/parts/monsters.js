'use strict';

/* ==================== 功能 ====================
 * 怪物 —— 按波次生成、朝篝火走、带走路帧动画。
 *
 * 怎么用：monsters.startWave(1);  （点开始战斗时调）
 *       出怪进度写在 state.waveNo / state.spawnLeft，清波由触发表（triggers/）判
 *       怪走进篝火受击半径就停住，按自己那行的 attackGap / damage 扣 state.campfireHp
 * 约定：怪的模板行写 monster: true；走路帧 = 图集里以 frame 开头的那些（排序后循环）；
 *       起点在屏幕外四边随机；每帧朝 role: 'target' 那行的中心走（复用 moveTo）。
 * ==============================================*/

var state = require('./state.js');
var queue = require('../../../../support/renderQueue.js');
var moveTo = require('../../../../support/moveTo.js');
var frameAnim = require('../../../../support/frameAnim.js');
var ratioToPx = require('../../../../support/ratioToPx.js');
var toPixels = require('../toPixels.js');
var drawItems = require('./drawItems.js');
var rowUtil = require('./rowUtil.js');

// 怪的模板行（按名字）
function monsterRow(name) {
  for (var i = 0; i < state.rows.length; i++) {
    var r = state.rows[i];
    if (r.monster && r.name === name) return r;
  }

  throw new Error('[monster] no such monster: ' + name);
}

// 波次行（第几波）
function waveRow(no) {
  for (var i = 0; i < state.rows.length; i++) {
    if (state.rows[i].wave === no) return state.rows[i];
  }

  throw new Error('[monster] no such wave: ' + no);
}

// 该往哪走：role 'target' 那一行的中心（篝火）
function targetPoint() {
  var t = rowUtil.roleRow('target');
  var asset = rowUtil.assetOf(t);
  var rect = toPixels.singleRect(t, asset, t.frame || 'default');

  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

// 走路帧名：图集里以 frame 开头的那些（名字带零填充，直接按字符串排序）
function framesOf(row, asset) {
  var keys = Object.keys(asset.frames);
  var out = [];

  for (var i = 0; i < keys.length; i++) {
    if (keys[i].indexOf(row.frame) === 0) out.push(keys[i]);
  }

  out.sort();
  if (!out.length) throw new Error('[monster] no frames for ' + row.frame);

  return out;
}

// 屏幕外四边随机取一个点
function edgePoint() {
  var side = Math.floor(Math.random() * 4);
  var r = 0.2 + Math.random() * 0.6;
  var m = 0.06;   // 出场时在屏幕外多远（比例）

  if (side === 0) return { x: ratioToPx.px(-m, 'x'), y: ratioToPx.px(r, 'y') };
  if (side === 1) return { x: ratioToPx.px(1 + m, 'x'), y: ratioToPx.px(r, 'y') };
  if (side === 2) return { x: ratioToPx.px(r, 'x'), y: ratioToPx.px(-m, 'y') };

  return { x: ratioToPx.px(r, 'x'), y: ratioToPx.px(1 + m, 'y') };
}

// 生成一只：建矩形 + 画出来 + 每帧朝篝火走
function spawn(row) {
  var asset = rowUtil.assetOf(row);
  var names = framesOf(row, asset);
  var f = asset.frames[names[0]];

  var w = Math.round(ratioToPx.px(row.imgW, 'x'));
  var h = Math.round(w * f.h / f.w);

  var start = edgePoint();
  var rect = { x: start.x - w / 2, y: start.y - h / 2, w: w, h: h };

  // 画的时候用的行：带 animRun（走路帧循环）
  var live = {
    frame: row.frame,
    animRun: frameAnim.create({ names: names, fps: row.fps }),
  };

  var item = queue.add({
    layer: rowUtil.layerOf(row, queue.LAYER.card),
    draw: drawItems.wrapZoom({ part: 'field' }, drawItems.makeSingleDraw(asset, live, rect)),
  });

  var m = {
    x: start.x, y: start.y, to: targetPoint(), speed: row.speed,
    hp: row.hp, coin: row.coin, rect: rect, item: item, dead: false, done: false, bite: 0,
  };

  state.monsters.push(m);

  // 受击半径 = 格子宽 × campfireRule.hitRadius；啃的节奏用这只怪自己的 attackGap / damage
  var rule = rowUtil.roleRow('campfireRule');
  var reach = state.cells[0].rect.w * rule.hitRadius;

  state.walkers.push({
    update: function (dt) {
      if (m.dead) return;

      // 贴到篝火了：按间隔啃耐久
      if (m.done) {
        m.bite -= dt;
        if (m.bite > 0) return;

        m.bite = row.attackGap;
        state.campfireHp = Math.max(0, state.campfireHp - row.damage);
        rowUtil.roleRow('life').text = String(state.campfireHp);

        console.log('[scene] campfire hp ' + state.campfireHp);
        return;
      }

      var next = moveTo.step({ x: m.x, y: m.y }, m.to, m.speed * dt / 1000);

      m.x = next.x;
      m.y = next.y;
      rect.x = Math.round(m.x - rect.w / 2);
      rect.y = Math.round(m.y - rect.h / 2);

      // 走进受击半径就停住，开始啃
      var dx = m.to.x - m.x;
      var dy = m.to.y - m.y;

      if (next.arrived || dx * dx + dy * dy <= reach * reach) {
        m.done = true;
        m.bite = row.attackGap;
      }
    },
  });

  return m;
}

// 还有活着的怪吗（state.monsters 里的旧怪也不算）
function allDead() {
  for (var i = 0; i < state.monsters.length; i++) {
    if (!state.monsters[i].dead) return false;
  }

  return true;
}

// 开一波：每 gap 毫秒出一只，共 count 只
function startWave(no) {
  var w = waveRow(no);
  var timer = 0;

  state.waveNo = no;
  state.spawnLeft = w.count;

  state.walkers.push({
    update: function (dt) {
      if (state.spawnLeft <= 0) return;

      timer -= dt;
      if (timer > 0) return;

      spawn(monsterRow(w.monster));
      state.spawnLeft--;
      timer = w.gap;
    },
  });

  // 顶部波次文字（role: wave 那一行）
  rowUtil.roleRow('wave').text = '第 ' + no + ' 波';

  console.log('[scene] wave ' + no + ' x' + w.count + ' ' + w.monster);
}

module.exports = {
  spawn: spawn,
  startWave: startWave,
  allDead: allDead,
};
