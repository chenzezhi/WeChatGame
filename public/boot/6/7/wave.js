'use strict';

/* ==================== 功能 ====================
 * 第 6 步 7 战斗 —— 波次、怪物、发射、Boss 标题、整体缩放。
 *
 * 怪物和子弹都是内存对象，用一个常驻队列项画（不动态增删队列）。
 * 数据来源：怪物属性在 config/objects/monsters.js，格子上的武器在 6/6。
 * ==============================================*/

/* ==================== 约定 ====================
 * 一波打完 → 退出战斗、缩放复位，波次累加，等下一次点开始战斗
 * 每 5 波出 Boss，屏幕上方出标题：抖 3 秒 → 淡出 1 秒
 * 篝火血量归零 → 直接判负：血量回满、退出战斗
 * 发射：人物每到一个格子，如果格子上有武器，就朝最近的怪物打一发
 * 所有"每帧"的东西都挂在 support/tick.js 上，不改主循环
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var queue = require('../../../support/renderQueue.js');
var tick = require('../../../support/tick.js');
var anim = require('../../../support/anim.js');
var drawFrameMod = require('../../../support/drawFrame.js');
var screen = require('../../2/setCoordinateBase.js');
var play = require('../6/play.js');
var ART = require('../../../../config/art.js');

var HP_MAX = 100;            // 篝火满血
var BOSS_EVERY = 5;          // 每几波出 Boss
var HIT_RANGE = 22;          // 子弹命中距离，像素
var TITLE_SHAKE = 3000;      // 标题抖动多久
var TITLE_FADE = 1000;       // 之后淡出多久
var TITLE_FRAME = 'dragonQuestTitleDi';   // Boss 来袭标题（UI 图集里，可换）

var scene = runtime.get('scene') || {};
var data = runtime.get('data') || {};
var objects = scene.objects || {};
var blocks = scene.blocks || [];
var frames = data.frames || {};
var assets = runtime.get('assets') || {};

// ── 状态
var wave = 0;
var hp = HP_MAX;
var fighting = false;
var monsters = [];
var bullets = [];
var title = { 开始: 0 };     // 标题开始抖动的时间，0 = 不显示

// 篝火中心和血量文字对象
var fireCenter = { x: 0.5, y: 0.43 };
var hpLabel = objects['生命值数字'] || null;

if (objects['篝火'] && objects['篝火'].rect) {
  var fr = objects['篝火'].rect;
  fireCenter = {
    x: (fr.x + fr.w / 2) / screen.screenW,
    y: (fr.y + fr.h / 2) / screen.screenH,
  };
}

// 怪物的帧序列：按前缀从帧表里抓，排好序
function seqOf(prefix) {
  var out = [];
  var k;

  for (k in frames) {
    if (!Object.prototype.hasOwnProperty.call(frames, k)) continue;
    if (k.indexOf(prefix) === 0) out.push(k);
  }

  out.sort();
  return out;
}

// 按档分组：档 → [属性行…]（同一档里随机抽一个）
var TIERS = { 普通: [], 精英: [], boss: [] };

(function () {
  var rows = data.rows || [];

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r['类型'] !== 'monster') continue;

    var tier = String(r['档'] === undefined ? '' : r['档']).trim() || '普通';
    if (!TIERS[tier]) TIERS[tier] = [];
    TIERS[tier].push(r);
  }
})();

// 帧序列缓存：帧前缀 → 帧名数组
var SEQS = {};

function seqFor(def) {
  var prefix = String(def['帧'] === undefined ? '' : def['帧']);
  if (!SEQS[prefix]) SEQS[prefix] = seqOf(prefix);
  return SEQS[prefix];
}

// 这一档里随机挑一种
function pickDef(tier) {
  var list = TIERS[tier] || [];
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}

// ── 小工具

function now() {
  return Date.now();
}

function centerOf(r) {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function dist(a, b) {
  var dx = a.x - b.x;
  var dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function syncHp() {
  if (hpLabel) hpLabel['文字'] = String(Math.max(0, Math.round(hp)));
}

// ── 生成怪物

function spawn(tier) {
  var def = pickDef(tier);
  if (!def) return;

  var fromLeft = Math.random() < 0.5;
  var x = fromLeft ? -0.05 : 1.05;
  var y = 0.15 + Math.random() * 0.3;

  monsters.push({
    档: tier,
    名字: def['名字'],
    帧序列: seqFor(def),
    帧速: Number(def['帧速']) || 8,
    生命: Number(def['生命']) || 10,
    生命上限: Number(def['生命']) || 10,
    伤害: Number(def['伤害']) || 1,
    速度: Number(def['速度']) || 20,
    间隔: Number(def['间隔']) || 1000,
    缩放: Number(def['缩放']) || 0.12,
    x: x,
    y: y,
    上次打: 0,
    phase: Math.random() * 1000,
  });
}

// ── 一波

function beginWave() {
  wave = wave + 1;
  fighting = true;
  monsters = [];
  bullets = [];

  var normal = 3 + wave;
  var i;

  for (i = 0; i < normal; i++) spawn(i % 4 === 3 ? '精英' : '普通');

  var isBoss = wave % BOSS_EVERY === 0;

  if (isBoss) {
    spawn('boss');
    title = { 开始: now() };
  }

  // 画面整体缩到 70%：战斗时留出边上的空间
  runtime.set('缩放', {
    倍数: 0.7,
    x: screen.screenW / 2,
    y: screen.screenH * fireCenter.y,
  });

  console.log('[wave] 第 ' + wave + ' 波，怪物 ' + monsters.length + ' 个' +
    (isBoss ? '（Boss）' : ''));
}

function endWave(win) {
  fighting = false;
  monsters = [];
  bullets = [];

  runtime.set('缩放', { 倍数: 1, x: 0, y: 0 });

  console.log('[wave] 第 ' + wave + ' 波' + (win ? '清完' : '失败'));

  if (!win) {
    hp = HP_MAX;
    syncHp();
  }

  // 打完一波给点银币，能接着买
  play.addCoin(3 + wave);
}

// ── 每帧推进

function step(dt) {
  if (title['开始']) {
    if (now() - title['开始'] > TITLE_SHAKE + TITLE_FADE) title = { 开始: 0 };
  }

  if (!fighting) return;

  var fire = fireCenter;
  var i;

  // 1 怪物走向篝火，到了就打
  for (i = 0; i < monsters.length; i++) {
    var m = monsters[i];
    var d = dist(m, fire);
    var reach = 0.035;   // 到篝火中心这么近就算到了

    if (d > reach) {
      var pxPerSec = m.速度 / screen.screenH;   // 比例/秒（纵向基准）
      var stepLen = pxPerSec * dt / 1000;
      m.x += (fire.x - m.x) / d * stepLen;
      m.y += (fire.y - m.y) / d * stepLen;
      continue;
    }

    // 到了：按间隔扣血
    if (now() - m.上次打 >= m.间隔) {
      m.上次打 = now();
      hp = hp - m.伤害;
      syncHp();

      if (hp <= 0) {
        hp = 0;
        syncHp();
        endWave(false);
        return;
      }
    }
  }

  // 2 子弹飞向目标
  for (i = bullets.length - 1; i >= 0; i--) {
    var b = bullets[i];
    var target = monsters[b.目标];

    if (!target) {
      bullets.splice(i, 1);
      continue;
    }

    var bd = dist(b, target);
    var speed = 0.9 / screen.screenH * dt;

    if (bd <= speed || bd * screen.screenH < HIT_RANGE) {
      target.生命 = target.生命 - b.伤害;
      bullets.splice(i, 1);

      if (target.生命 <= 0) monsters.splice(b.目标, 1);
      continue;
    }

    b.x += (target.x - b.x) / bd * speed;
    b.y += (target.y - b.y) / bd * speed;
  }

  // 3 怪全没了 → 这波清完
  if (!monsters.length) endWave(true);
}

// 人物到格子 → 那一格有武器就开火
function onArrive(cell) {
  if (!fighting) return;

  var weapon = play.gridWeapon(cell);
  if (!weapon) return;
  if (!monsters.length) return;

  var b = blocks[cell - 1];
  if (!b) return;

  var c = centerOf(b.rect);
  var target = 0;
  var bestD = 1e9;
  var i;

  for (i = 0; i < monsters.length; i++) {
    var d = dist({ x: c.x, y: c.y }, monsters[i]);
    if (d < bestD) {
      bestD = d;
      target = i;
    }
  }

  bullets.push({
    x: c.x,
    y: c.y,
    目标: target,
    伤害: Number(weapon['伤害']) || 1,
    图标: weapon['图标'] || '',
  });
}

// ── 绘制（三个常驻项）

function drawMonsters(c) {
  var i;
  var t = now();

  for (i = 0; i < monsters.length; i++) {
    var m = monsters[i];
    var name = anim.at(m.帧序列, m.帧速, t + m.phase);
    if (!name || !frames[name]) continue;

    var w = screen.size(m.缩放);
    var f = frames[name];
    var h = w * (f.h / f.w);
    var x = m.x * screen.screenW;
    var y = m.y * screen.screenH;

    drawFrameMod.drawFrame(c, { img: assets['怪物'] && assets['怪物'].img, frames: frames },
      name, { x: x - w / 2, y: y - h / 2, w: w, h: h });
  }
}

function drawBullets(c) {
  var img = assets['道具'] && assets['道具'].img;
  if (!img) return;

  var i;

  for (i = 0; i < bullets.length; i++) {
    var b = bullets[i];
    var f = frames[b.图标];
    if (!f) continue;

    var w = screen.size(0.05);
    var h = w * (f.h / f.w);

    drawFrameMod.drawFrame(c, { img: img, frames: frames }, b.图标, {
      x: b.x * screen.screenW - w / 2,
      y: b.y * screen.screenH - h / 2,
      w: w,
      h: h,
    });
  }
}

function drawTitle(c) {
  if (!title['开始']) return;

  var f = frames[TITLE_FRAME];
  if (!f) return;

  var passed = now() - title['开始'];
  var w = screen.screenW * 0.72;
  var h = w * (f.h / f.w);
  var x = (screen.screenW - w) / 2;
  var y = screen.screenH * 0.1;

  // 前 3 秒抖，之后 1 秒淡出
  if (passed < TITLE_SHAKE) {
    x += Math.sin(passed / 24) * 8;
  } else {
    c.save();
    c.globalAlpha = Math.max(0, 1 - (passed - TITLE_SHAKE) / TITLE_FADE);
  }

  drawFrameMod.drawFrame(c, { img: assets['map'] && assets['map'].img, frames: frames },
    TITLE_FRAME, { x: x, y: y, w: w, h: h });

  if (passed >= TITLE_SHAKE) c.restore();
}

// 缩放之后，屏幕边缘会露黑：把背景按"反缩放"再铺一次，正好补满
// 这块画在背景层下面（LAYER.bg - 1），不挡任何东西
function drawPad(c) {
  var z = runtime.get('缩放');
  var k = (z && z.倍数 > 0) ? z.倍数 : 1;

  if (k === 1) return;

  var bg = assets['bg'];
  if (!bg || !bg.img) return;

  var cx = z.x;
  var cy = z.y;

  drawFrameMod.drawFrame(c, bg, 'default', {
    x: cx + (0 - cx) / k,
    y: cy + (0 - cy) / k,
    w: screen.screenW / k,
    h: screen.screenH / k,
  });
}

// 战斗时压暗边缘：整屏铺一张阴影，乘算，中心更亮（art.js 的 vignette）
function drawVignette(c) {
  var z = runtime.get('缩放');
  if (!z || !(z.倍数 > 0) || z.倍数 === 1) return;

  var a = assets['阴影'];
  if (!a || !a.img) return;

  var cfg = ART.vignette || {};

  // 关键：这一项在缩放变换里面，所以坐标要用"反缩放"算，画出来才正好铺满整屏。
  // 直接把 (0,0,screenW,screenH) 丢进去的话，会被缩到中间一小块。
  var k = z.倍数;
  var cx = z.x;
  var cy = z.y;

  c.save();
  c.globalAlpha = (cfg.alpha > 0) ? cfg.alpha : 0.75;
  c.globalCompositeOperation = cfg.blend || 'multiply';
  drawFrameMod.drawFrame(c, a, 'default', {
    x: cx + (0 - cx) / k,
    y: cy + (0 - cy) / k,
    w: screen.screenW / k,
    h: screen.screenH / k,
  });
  c.restore();
}

// ── 接线

hooks.on('点击开始战斗', function () {
  if (fighting) return;
  beginWave();
});

hooks.on('到达格子', onArrive);

// 重开：回到第 0 波、满血
hooks.on('重新开始', function () {
  fighting = false;
  wave = 0;
  hp = HP_MAX;
  monsters = [];
  bullets = [];
  title = { 开始: 0 };
  runtime.set('缩放', { 倍数: 1, x: 0, y: 0 });
  syncHp();
});

tick.on(step);

queue.add({ 层: queue.LAYER.bg - 1, draw: drawPad });
queue.add({ 层: queue.LAYER.fx, draw: drawMonsters });
queue.add({ 层: queue.LAYER.ui + 1, draw: drawBullets });
queue.add({ 层: queue.LAYER.log - 2, draw: drawVignette });
queue.add({ 层: queue.LAYER.log - 1, draw: drawTitle });

syncHp();

module.exports = {
  wave: function () { return wave; },
  hp: function () { return hp; },
  fighting: function () { return fighting; },
  fireCenter: fireCenter,
};
