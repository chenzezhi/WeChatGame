'use strict';

/* ==================== 功能 ====================
 * 第 6 步 7 战斗 —— 波次、怪物、发射、旋刃、功能卡、Boss 标题、整体缩放。
 *
 * 规则照旧项目 test/public/core/battle.js：
 *   波次从表里查（没有就按 waveBase + waveAdd 算），血量/移速按波次成长
 *   武器按 间隔 发射，多发的角度均分；旋刃先蓄力变大再飞出去，按转速决定伤害频率
 *   加耐久卡补血、加速卡临时提速；怪走到篝火按 间隔 扣耐久，耐久归零判负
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
var world = require('../../../support/world.js');
var COMBAT = require('../../../../config/combat.js');

var scene = runtime.get('scene') || {};
var data = runtime.get('data') || {};
var objects = scene.objects || {};
var blocks = scene.blocks || [];
var frames = data.frames || {};
var assets = runtime.get('assets') || {};
var rows = data.rows || [];

// ── 状态
var hp = COMBAT.cellHp;
var wave = 0;
var fighting = false;
var monsters = [];
var bullets = [];
var time = 0;                 // 累计毫秒
var plan = [];                // 本波还没生成的怪
var spawnTimer = 0;
var gapMs = 1000;
var hpPulseT = 0;
var bossBannerAt = -1;
var speedBoost = { mul: 1, left: 0 };

// 缩放过渡：开始战斗时 1 → battleZoom（600ms），结束时缩回 1（300ms）
var zoom = { 从: 1, 到: 1, t: 0, 时长: 0 };
var lastFire = [];            // 格号 → 上次发射时间

// 篝火中心与半径（旧项目：受击半径 = 格子宽 × campfireRadiusRatio）
var fireCenter = { x: 0.5, y: 0.43 };
var cellW = 80;

if (objects['篝火'] && objects['篝火'].rect) {
  var fr = objects['篝火'].rect;
  fireCenter = {
    x: (fr.x + fr.w / 2) / screen.screenW,
    y: (fr.y + fr.h / 2) / screen.screenH,
  };
}

if (blocks.length && blocks[0].rect) cellW = screen.px(blocks[0].rect.w, 'x');

var fireRadius = cellW * (COMBAT.campfireRadiusRatio || 0.45) / screen.screenH;

var hpLabel = objects['生命值数字'] || null;

// ── 查表

function rowsOf(type) {
  var out = [];
  var n;

  for (n = 0; n < rows.length; n++) {
    if (rows[n]['类型'] === type) out.push(rows[n]);
  }

  return out;
}

var waveRows = rowsOf('wave');
var monsterRows = rowsOf('monster');

function monsterRow(name) {
  var n;

  for (n = 0; n < monsterRows.length; n++) {
    if (monsterRows[n]['名字'] === name) return monsterRows[n];
  }

  return null;
}

function waveRow(n) {
  var k;

  for (k = 0; k < waveRows.length; k++) {
    if (Number(waveRows[k]['波次']) === n) return waveRows[k];
  }

  return null;
}

// 该档的怪：普通/精英/boss
function monstersOfTier(tier) {
  var out = [];
  var n;

  for (n = 0; n < monsterRows.length; n++) {
    if (String(monsterRows[n]['档']).trim() === tier) out.push(monsterRows[n]);
  }

  return out;
}

// 帧序列：前缀 + _帧号，排好序
var seqCache = {};

function seqOf(prefix) {
  if (seqCache[prefix]) return seqCache[prefix];

  var out = [];
  var k;

  for (k in frames) {
    if (!Object.prototype.hasOwnProperty.call(frames, k)) continue;
    if (k.indexOf(prefix) === 0) out.push(k);
  }

  out.sort();
  seqCache[prefix] = out;
  return out;
}

// ── 小工具

function centerOf(r) {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function dist(a, b) {
  var dx = a.x - b.x;
  var dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// 当前缩放倍数（过渡要用它当起点）
function 当前缩放() {
  var z = runtime.get('缩放');
  return (z && z.倍数 > 0) ? z.倍数 : 1;
}

function syncHp() {
  if (hpLabel) hpLabel['文字'] = String(Math.max(0, Math.round(hp)));
}

// ── 建波

function buildPlan(n) {
  var out = [];
  var hpMul = Math.pow(COMBAT.hpGrowth || 1.18, n - 1);
  var rec = waveRow(n);
  var count;
  var name;
  var i;

  if (rec) {
    count = Math.max(1, Math.floor(Number(rec['数量']) || 1));
    name = String(rec['怪物'] || 'slime');
    gapMs = Math.max(200, Number(rec['间隔']) || 1200);

    for (i = 0; i < count; i++) {
      var mr = monsterRow(name);
      if (mr) out.push({ rec: mr, hpMul: hpMul });
    }
  } else {
    // 表里没有的波次：按数量公式，普通/精英混着来
    count = Math.max(1, Math.round((COMBAT.waveBase || 4) + (n - 1) * (COMBAT.waveAdd || 2.2)));
    gapMs = Math.max(400, 1400 - (n - 1) * 90);

    var normals = monstersOfTier('normal');
    var elites = monstersOfTier('elite');

    for (i = 0; i < count; i++) {
      var useElite = elites.length && n >= (COMBAT.eliteFrom || 3) && i % 3 === 2;
      var pool = useElite ? elites : (normals.length ? normals : elites);
      if (!pool.length) break;
      out.push({ rec: pool[Math.floor(Math.random() * pool.length)], hpMul: hpMul });
    }
  }

  // 每 bossEvery 波补一个 boss
  if (COMBAT.bossEvery && n % COMBAT.bossEvery === 0) {
    var bosses = monstersOfTier('boss');
    if (bosses.length) out.push({ rec: bosses[0], hpMul: hpMul });
  }

  return out;
}

// ── 生成怪

// 屏幕外四边随机（spawnMargin 像素）
function spawnPoint() {
  var m = COMBAT.spawnMargin || 0;
  var side = Math.floor(Math.random() * 4);

  if (side === 0) return { x: Math.random() * screen.screenW, y: -m };
  if (side === 1) return { x: screen.screenW + m, y: Math.random() * screen.screenH };
  if (side === 2) return { x: Math.random() * screen.screenW, y: screen.screenH + m };
  return { x: -m, y: Math.random() * screen.screenH };
}

function spawnOne() {
  if (!plan.length) return;

  var item = plan.shift();
  var rec = item.rec;
  var p = spawnPoint();

  monsters.push({
    rec: rec,
    名字: rec['名字'],
    档: String(rec['档']).trim(),
    生命: Math.round((Number(rec['生命']) || 1) * item.hpMul),
    生命上限: Math.round((Number(rec['生命']) || 1) * item.hpMul),
    伤害: Number(rec['伤害']) || 1,
    速度: Number(rec['速度']) || 20,
    间隔: Number(rec['间隔']) || 1000,
    银币: Number(rec['银币']) || 0,
    缩放: Number(rec['缩放']) || 0.5,
    帧序列: seqOf(String(rec['帧'] || '')),
    帧速: Number(rec['帧速']) || 10,
    x: p.x,
    y: p.y,
    攻击中: false,
    攻击计时: Number(rec['间隔']) || 1000,
    相位: Math.random() * 1000,
    闪白: 0,
    击退x: 0,
    击退y: 0,
  });

  if (String(rec['档']).trim() === 'boss' && bossBannerAt < 0) bossBannerAt = time;
}

// ── 波次流程

function startWave() {
  if (fighting) return;

  var n = wave + 1;
  var p = buildPlan(n);

  if (!p.length) {
    console.log('[wave] 第 ' + n + ' 波没有可生成的怪');
    return;
  }

  wave = n;
  fighting = true;
  plan = p;
  spawnTimer = 0;
  monsters = [];
  bullets = [];
  bossBannerAt = -1;

  // 开始战斗的动画：画面在 600ms 内缩到 battleZoom
  zoom = { 从: 1, 到: COMBAT.battleZoom || 0.5, t: 0, 时长: 600 };

  runtime.set('战斗进行中', true);
  if (play.rebuildHit) play.rebuildHit();

  console.log('[wave] 第 ' + n + ' 波开始，共 ' + p.length + ' 只，间隔 ' + gapMs);
}

function endWave(win) {
  fighting = false;
  monsters = [];
  bullets = [];
  plan = [];
  speedBoost = { mul: 1, left: 0 };

  zoom = { 从: 当前缩放(), 到: 1, t: 0, 时长: 300 };

  runtime.set('战斗进行中', false);
  if (play.rebuildHit) play.rebuildHit();

  if (!win) {
    hp = COMBAT.cellHp;
    syncHp();
    console.log('[wave] 篝火耐久归零，判负，耐久回满');
    hooks.emit('战斗失败', wave);
    return;
  }

  // 通关奖励：第 1 波 10，之后 +1
  var bonus = (COMBAT.waveClearBase || 10) + Math.max(0, wave - 1);

  play.addCoin(bonus);
  console.log('[wave] 第 ' + wave + ' 波清完，奖励 ' + bonus + '，银币 ' + play.coin());
}

// ── 命中反馈

function hitFeedback(m, vx, vy) {
  if (m.闪白 <= 0) m.闪白 = 70;

  m.击退x = Math.max(-10, Math.min(10, m.击退x + vx * 5));
  m.击退y = Math.max(-10, Math.min(10, m.击退y + vy * 5));
}

function killMonster(m) {
  m['活'] = false;
  m.alive = false;

  var bonus = m.银币 > 0 ? m.银币 + Math.max(0, wave - 1) : 0;

  if (bonus > 0) play.addCoin(bonus);
  hooks.emit('击杀', m);
}

// ── 每帧

function step(dt) {
  time += dt;

  if (hpPulseT > 0) hpPulseT -= dt;

  // 加速卡倒计时；倍率写给走路那一层（createObjects 每帧读）
  if (speedBoost.left > 0) {
    speedBoost.left -= dt;
    if (speedBoost.left <= 0) speedBoost = { mul: 1, left: 0 };
  }

  runtime.set('玩家速度倍', speedBoost.mul);

  if (bossBannerAt >= 0) {
    var bt = time - bossBannerAt;
    if (bt > (ART.bannerMs || 3000)) bossBannerAt = -1;
  }

  // 缩放过渡：缓出，开始战斗 600ms 缩到 battleZoom，结束 300ms 缩回 1
  if (zoom.时长 > 0) {
    zoom.t += dt;

    var zp = Math.min(1, zoom.t / zoom.时长);
    var ze = zp * (2 - zp);
    var zk = zoom.从 + (zoom.到 - zoom.从) * ze;

    runtime.set('缩放', {
      倍数: zk,
      x: screen.screenW / 2,
      y: screen.screenH * fireCenter.y,
    });

    if (zp >= 1) zoom.时长 = 0;
  }

  if (!fighting) return;

  var i;
  var j;

  // 1 按节奏生成
  if (plan.length) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnOne();
      spawnTimer = gapMs;
    }
  }

  // 2 怪物移动 / 攻击
  for (i = 0; i < monsters.length; i++) {
    var m = monsters[i];

    m.闪白 = m.闪白 > 0 ? m.闪白 - dt : 0;
    m.击退x *= 0.86;
    m.击退y *= 0.86;
    if (Math.abs(m.击退x) < 0.3) m.击退x = 0;
    if (Math.abs(m.击退y) < 0.3) m.击退y = 0;

    var fx = fireCenter.x * screen.screenW;
    var fy = fireCenter.y * screen.screenH;
    var d = dist(m, { x: fx, y: fy });

    if (d <= fireRadius * screen.screenH) m.攻击中 = true;

    if (m.攻击中) {
      m.攻击计时 -= dt;

      if (m.攻击计时 <= 0) {
        m.攻击计时 = m.间隔;
        hp -= m.伤害;
        hpPulseT = 260;
        syncHp();
        hooks.emit('篝火被击', m);

        if (hp <= 0) {
          hp = 0;
          syncHp();
          endWave(false);
          return;
        }
      }

      continue;
    }

    var stepLen = m.速度 * Math.pow(COMBAT.speedGrowth || 1.02, wave - 1) *
      (m.档 === 'boss' ? (COMBAT.bossSpeedMul || 0.55) : 1) * dt / 1000;

    if (d > 0.0001) {
      m.x += (fx - m.x) / d * stepLen;
      m.y += (fy - m.y) / d * stepLen;
    }
  }

  // 3 格子上有武器的：按间隔发射
  for (i = 1; i < blocks.length + 1; i++) {
    fireFromCell(i, dt);
  }

  // 4 子弹
  updateBullets(dt);

  // 5 清死怪；清完就过波
  var alive = [];

  for (i = 0; i < monsters.length; i++) {
    if (monsters[i].alive !== false) alive.push(monsters[i]);
  }

  monsters = alive;

  if (!plan.length && !monsters.length) endWave(true);
}

// 一格武器开火
function fireFromCell(cell, dt) {
  var g = play.gridWeapon(cell);
  var b = blocks[cell - 1];

  if (!g || !b) return;

  var def = g['def'];
  if (!def) return;
  if (String(def['种类']).trim() !== 'weapon') return;   // 加耐久/加速不发射

  var now = time;
  var cd = Number(def['间隔']) || 0;

  if (now - (lastFire[cell] || -1e9) < cd) return;
  if (!monsters.length) return;

  var c = centerOf(b.rect);
  var cx = c.x * screen.screenW;
  var cy = c.y * screen.screenH;

  var shots = Math.max(1, Math.floor(Number(def['发数']) || 1));
  var spin = String(def['形状']).trim() === 'spin';
  var gap = (COMBAT.shotGapMs || 70) * (spin ? 1 : 0);
  var ring = screen.px(b.rect.w, 'x') * 0.16;

  // 目标：最近的怪（旋刃每个刃打不同目标）
  var sorted = monsters.slice().sort(function (p, q) {
    return dist(p, { x: cx, y: cy }) - dist(q, { x: cx, y: cy });
  });

  if (!sorted.length) return;

  for (var n = 0; n < shots; n++) {
    var target = spin ? sorted[n % sorted.length] : sorted[0];
    var a = Math.PI * 2 * n / Math.max(1, shots);

    bullets.push({
      旋刃: spin,
      x: cx + Math.cos(a) * ring,
      y: cy + Math.sin(a) * ring,
      目标: target,
      偏移x: spin ? 0 : Math.cos(a) * (COMBAT.hitRadius || 30) * 0.6,
      偏移y: spin ? 0 : Math.sin(a) * (COMBAT.hitRadius || 30) * 0.6,
      速度: Number(def['弹速']) || 300,
      伤害: Number(def['伤害']) || 0,
      形状: def['形状'],
      颜色: def['颜色'],
      转速: Number(def['转速']) || 6,
      放大: Number(def['放大']) || 2,
      半径: Number(def['半径']) || 40,
      起飞: now + n * gap,
      寿命: 0,
      角: Math.random() * Math.PI,
      放大倍: 1,
      打中: [],
    });
  }

  lastFire[cell] = now;
  hooks.emit('发射', def);
}

function updateBullets(dt) {
  var hitR = COMBAT.hitRadius || 30;
  var lifeMs = COMBAT.bulletLifeMs || 12000;
  var i;
  var k;

  for (i = bullets.length - 1; i >= 0; i--) {
    var b = bullets[i];

    if (b.起飞 > time) continue;          // 多发之间的间隔还没到

    b.寿命 += dt;

    if (b.寿命 > lifeMs) {
      bullets.splice(i, 1);
      continue;
    }

    // 旋刃：先蓄力变大（原地），之后飞出去
    if (b.旋刃) {
      var charge = COMBAT.spinChargeMs || 1000;

      if (b.寿命 < charge) {
        b.放大倍 = 1 + (b.寿命 / charge) * (b.放大 - 1);
        b.角 += b.转速 * 1.6 * dt / 1000;
        continue;
      }

      b.放大倍 = b.放大;
      b.角 += b.转速 * dt / 1000;

      if (!b.方向) {
        var t0 = b.目标 && b.目标.alive !== false ? b.目标 : monsters[0];
        if (!t0) { bullets.splice(i, 1); continue; }
        var dx0 = t0.x - b.x;
        var dy0 = t0.y - b.y;
        var l0 = Math.sqrt(dx0 * dx0 + dy0 * dy0) || 1;
        b.方向 = { x: dx0 / l0, y: dy0 / l0 };
      }

      var sp = b.速度 * dt / 1000;
      b.x += b.方向.x * sp;
      b.y += b.方向.y * sp;

      // 圆形范围伤害，每刃×每怪独立冷却（转速越快打得越密）
      var reach = (b.半径 * b.放大倍) + (cellW * (COMBAT.monsterSizeRatio || 0.5) / 2);
      var hitCd = 4200 / (b.转速 || 6);

      for (k = 0; k < monsters.length; k++) {
        var m2 = monsters[k];
        if (m2.alive === false) continue;

        var dd = dist(b, m2);
        if (dd > reach) continue;

        var rec2 = null;
        var q;

        for (q = 0; q < b.打中.length; q++) {
          if (b.打中[q].怪 === m2) rec2 = b.打中[q];
        }

        if (rec2 && time - rec2.at < hitCd) continue;

        if (rec2) rec2.at = time;
        else b.打中.push({ 怪: m2, at: time });

        m2.生命 -= b.伤害;
        hitFeedback(m2, 0, 0);
        hooks.emit('命中', m2);

        if (m2.生命 <= 0) killMonster(m2);
      }

      continue;
    }

    // 普通子弹：追目标
    var t = b.目标;

    if (t && t.alive !== false) {
      var tx = t.x + b.偏移x;
      var ty = t.y + b.偏移y;
      var dx = tx - b.x;
      var dy = ty - b.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var stepLen = b.速度 * dt / 1000;

      b.x += dx / len * stepLen;
      b.y += dy / len * stepLen;

      if (len <= hitR + stepLen) {
        t.生命 -= b.伤害;
        hitFeedback(t, dx / len, dy / len);
        hooks.emit('命中', t);

        if (t.生命 <= 0) killMonster(t);

        bullets.splice(i, 1);
        continue;
      }

      continue;
    }

    // 目标没了：直飞，寿命到就消失
    if (!b.方向) b.方向 = { x: 1, y: 0 };
    b.x += b.方向.x * b.速度 * dt / 1000;
    b.y += b.方向.y * b.速度 * dt / 1000;
  }
}

// ── 人物到格子：功能卡生效

function onArrive(cell) {
  if (!fighting) return;

  var g = play.gridWeapon(cell);
  if (!g) return;

  var def = g['def'];
  if (!def) return;

  var type = String(def['种类']).trim();

  if (type === 'heal') {
    var add = Number(def['加耐久']) || 0;
    if (add > 0 && hp > 0) {
      hp = Math.min(COMBAT.cellHp, hp + add);
      syncHp();
    }
    return;
  }

  if (type === 'speed') {
    speedBoost = {
      mul: Number(def['加速倍']) || 1,
      left: Number(def['持续']) || 0,
    };
    return;
  }
}

// ── 绘制

function drawPad(c) {
  var z = runtime.get('缩放');
  var k = (z && z.倍数 > 0) ? z.倍数 : 1;

  if (k === 1) return;

  var bg = assets['bg'];
  if (!bg || !bg.img) return;

  drawFrameMod.drawFrame(c, bg, 'default', {
    x: z.x + (0 - z.x) / k,
    y: z.y + (0 - z.y) / k,
    w: screen.screenW / k,
    h: screen.screenH / k,
  });
}

function drawMonsters(c) {
  var atlas = assets['怪物'];
  var i;

  if (!atlas || !atlas.img) return;

  var opened = world.begin(c);   // 怪物在战场里，跟棋盘一起缩放

  for (i = 0; i < monsters.length; i++) {
    var m = monsters[i];
    var name = anim.at(m.帧序列, m.帧速, time + m.相位);

    if (!name || !frames[name]) continue;

    var w = cellW * m.缩放;
    var f = frames[name];
    var h = w * (f.h / f.w);

    if (m.闪白 > 0) {
      c.save();
      c.globalAlpha = 0.65;
    }

    drawFrameMod.drawFrame(c, { img: atlas.img, frames: frames }, name, {
      x: m.x - w / 2 + m.击退x,
      y: m.y - h / 2 + m.击退y,
      w: w,
      h: h,
    });

    if (m.闪白 > 0) c.restore();
  }

  world.end(c, opened);
}

function drawBullets(c) {
  var atlas = assets['道具'];
  var i;

  if (!atlas || !atlas.img) return;

  var opened = world.begin(c);   // 子弹跟战场一起缩放

  for (i = 0; i < bullets.length; i++) {
    var b = bullets[i];
    if (b.起飞 > time) continue;

    var icon = ART.icon[b.形状];
    if (!icon || !frames[icon]) continue;

    var w = cellW * (COMBAT.bulletScale || 0.42) * (b.旋刃 ? b.放大倍 : 1);
    var f = frames[icon];
    var h = w * (f.h / f.w);

    c.save();
    c.translate(b.x, b.y);

    if (b.旋刃) c.rotate(b.角);

    drawFrameMod.drawFrame(c, { img: atlas.img, frames: frames }, icon, {
      x: -w / 2,
      y: -h / 2,
      w: w,
      h: h,
    });

    c.restore();
  }

  world.end(c, opened);
}

// Boss 来袭：art.js / monster 配置里的横幅
function drawBanner(c) {
  if (bossBannerAt < 0) return;

  var frameName = ART.bannerFrame || 'drawMapAni';
  var f = frames[frameName];
  if (!f) return;

  var bt = time - bossBannerAt;
  var total = ART.bannerMs || 3000;
  var shake = ART.bannerShakeMs || 1500;

  if (bt > total) return;

  var w = screen.screenW * (ART.bannerWidthRatio || 0.5);
  var h = w * (f.h / f.w);
  var x = (screen.screenW - w) / 2;
  var y = screen.screenH * (ART.bannerTopRatio || 0.167);

  // 前半段横向抖动，后半段淡出
  if (bt < shake) {
    x += Math.sin(bt / 24) * 8;
  } else {
    c.save();
    c.globalAlpha = Math.max(0, 1 - (bt - shake) / (total - shake));
  }

  drawFrameMod.drawFrame(c, { img: assets['map'] && assets['map'].img, frames: frames },
    frameName, { x: x, y: y, w: w, h: h });

  if (bt >= shake) c.restore();
}

function drawVignette(c) {
  var z = runtime.get('缩放');
  if (!z || !(z.倍数 > 0) || z.倍数 === 1) return;

  var a = assets['阴影'];
  if (!a || !a.img) return;

  var cfg = ART.vignette || {};

  // 现在只有战场缩放、界面不缩，所以整屏铺一张就行（不用反缩放）
  c.save();
  c.globalAlpha = (cfg.alpha > 0) ? cfg.alpha : 0.75;
  c.globalCompositeOperation = 'multiply';
  drawFrameMod.drawFrame(c, a, 'default', {
    x: 0,
    y: 0,
    w: screen.screenW,
    h: screen.screenH,
  });
  c.restore();
}

// ── 接线

hooks.on('点击开始战斗', startWave);
hooks.on('到达格子', onArrive);

hooks.on('重新开始', function () {
  fighting = false;
  wave = 0;
  hp = COMBAT.cellHp;
  monsters = [];
  bullets = [];
  plan = [];
  speedBoost = { mul: 1, left: 0 };
  bossBannerAt = -1;
  zoom = { 从: 1, 到: 1, t: 0, 时长: 0 };
  runtime.set('缩放', { 倍数: 1, x: 0, y: 0 });
  syncHp();
});

tick.on(step);

queue.add({ 层: queue.LAYER.fx, draw: drawMonsters });
queue.add({ 层: queue.LAYER.ui + 1, draw: drawBullets });
queue.add({ 层: queue.LAYER.log - 2, draw: drawVignette });
queue.add({ 层: queue.LAYER.log - 1, draw: drawBanner });

syncHp();

module.exports = {
  wave: function () { return wave; },
  hp: function () { return hp; },
  fighting: function () { return fighting; },
  speedMul: function () { return speedBoost.mul; },
  fireCenter: fireCenter,
};
