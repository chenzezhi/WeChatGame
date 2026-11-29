'use strict';

/* ==================== 功能 ====================
 * Battle —— 一局的战斗逻辑
 *
 * 只管数和规则：银币、篝火耐久、怪物、子弹、波次、武器合成。
 * 一行渲染代码都没有——坐标算出来交给 battle-view 去画。
 * ==============================================*/

/* ==================== 用法 ====================
 * const battle = Battle.create({ board, shop, player, width: w, height: h, config: COMBAT });
 * battle.placeWeapon(cell, 'arrow');   // 放武器或合成升级，返回 true/false
 * battle.startWave();                  // 开下一波（波次自动生成）
 * battle.refreshShop();                // 花银币补满卡槽
 * battle.update(dt);                   // 每帧推进，dt 单位毫秒
 * ==============================================*/

/* ==================== 注意 ====================
 * 坐标单位 px，速度 px/秒，时间毫秒。
 * 状态机：build（布阵）→ battle（战斗）→ build 或 over（耐久归零）。
 *
 * 武器用 { name, level, def } 表示，def 是武器表里对应等级的那一行。
 * 放到已有同名武器的格子上会升一级，满级后放不上。
 *
 * 子弹只追「屏幕内」的怪物，屏幕外的不算目标。
 * ==============================================*/

const Records = require('./records.js');

// 单只怪物
// rec - 怪物表里的一行
// x, y - 出生坐标，单位 px
// tx, ty - 目标点（篝火中心）
// hpMul - 波次血量倍率
function Monster(rec, x, y, tx, ty, hpMul) {
  this.rec = rec;
  this.x = x;
  this.y = y;
  this.tx = tx;
  this.ty = ty;
  this.hp = Math.round((rec.hp || 1) * (hpMul || 1));
  this.maxHp = this.hp;
  this.alive = true;

  // 走到篝火旁边后停下持续攻击
  this.attacking = false;
  this.atkTimer = rec.atkCd || 1000;

  // 动画计时，单位毫秒（给精灵图算当前第几帧）
  this.animT = 0;

  // 受击反馈：白闪剩余时间（毫秒）、击退偏移（会被拉回 0）
  this.flashT = 0;
  this.kx = 0;
  this.ky = 0;
}

// 单颗子弹
// def - 武器表里那一行（含 level / color / kind / damage）
// x, y - 出生坐标
// tx, ty - 目标偏移量，多发时错开落点，看起来才像一束
// target - 追踪的怪物对象
function Bullet(def, x, y, target, ox, oy) {
  this.def = def;
  this.x = x;
  this.y = y;
  this.ox = ox || 0;
  this.oy = oy || 0;
  this.target = target;
  this.life = 0;
  this.alive = true;

  // 飞行方向（单位向量）：目标活着时每帧朝它修正，目标没了就按这个方向直飞
  this.vx = 0;
  this.vy = -1;

  // 旋刃专用：自转角度、当前放大倍数、每只怪上次挨打的时间
  this.spin = false;
  this.spinAngle = 0;
  this.growScale = 1;
  this.hitAt = [];   // [{ m: 怪物, at: 时间戳 }]
}

// 一局战斗
// deps - { board, shop, player, width, height, config }
function Battle(deps) {
  const d = deps || {};
  const cfg = d.config || {};
  const tpl = cfg.template || {};
  const files = cfg.files || {};

  this.cfg = cfg;
  this.tpl = tpl;
  this.board = d.board || null;
  this.shop = d.shop || null;
  this.player = d.player || null;
  this.width = d.width || 0;
  this.height = d.height || 0;

  // 两张表，读不到就是空数组，游戏照样能起
  this.weaponDefs = safeLoad(files.weapons, '武器');
  this.monsterRecs = safeLoad(files.monsters, '怪物');

  // 数值状态
  this.coins = tpl.coins || 0;
  this.hp = tpl.cellHp || 0;
  this.wave = 0;
  this.state = 'build';   // build | battle | over

  // 运行时对象
  this.monsters = [];
  this.bullets = [];

  // 篝火：怪物要攻打的目标，也是防守目标
  this.cx = this.board ? this.board.originX + this.board.width / 2 : this.width / 2;
  this.cy = this.board ? this.board.originY + this.board.height / 2 : this.height / 2;

  const campR = tpl.campfireRadiusRatio == null ? 0.45 : tpl.campfireRadiusRatio;
  this.campfire = {
    x: this.cx,
    y: this.cy,
    r: (this.board ? this.board.cellW : 80) * campR,
  };

  this._time = 0;         // 累计毫秒
  this._plan = [];        // 这一波还没生成的怪物计划
  this._spawnTimer = 0;   // 距离下一只生成还要多久，单位毫秒
  this._gapMs = 1000;     // 生成间隔，单位毫秒
  this._shotQueue = [];   // 待发射的子弹（多发时间隔发出）

  // 调试计数：已发射多少发、命中多少次、上一次到格没开火的原因
  this.shotCount = 0;
  this.hitCount = 0;
  this.fireNote = '';
  this.lastWaveBonus = 0;   // 最近一次通关奖励了多少银币
  this.viewZoom = 1;        // 画面当前缩放，由 battle-view 每帧写入
  this.hpPulseT = 0;        // 掉血后爱心脉动剩余时间，单位毫秒
  this.bossBannerAt = -1;   // BOSS 首次出现的时间戳，-1 表示还没出现

  // 速度卡效果：乘几、还剩多少毫秒
  this.speedBoost = { mul: 1, left: 0 };

  // 抽奖状态机：off 正常 / chests 选宝箱 / rolling 滚动中 / result 出结果待拿
  this.gacha = {
    phase: 'off',
    saved: null,        // 抽奖前的三个槽位备份
    tier: -1,           // 买了第几个宝箱
    t: 0,               // 滚动计时，单位毫秒
    dur: 1400,          // 滚动总时长，单位毫秒
    tick: 0,            // 换图计时
    preview: [null, null, null],   // 滚动时显示的三张随机卡
    results: [null, null, null],   // 最终结果
    reward: 0,                     // 豹子奖励的银币
    jackpotT: 0,                   // 豹子提示还剩多少毫秒
  };

  // 外部回调
  this.onWaveStart = null;
  this.onWaveEnd = null;
  this.onOver = null;
  this.onStep = null;      // 人物踏进一个格子
  this.onShoot = null;     // 一次发射（多发算一次）
  this.onHit = null;       // 子弹命中
  this.onKill = null;      // 怪物阵亡
  this.onCampfireHit = null;  // 篝火被咬
  this.onPlace = null;     // 卡牌放上格子
  this.onCoin = null;      // 银币增加（击杀 / 卖卡 / 豹子）

  // 当前选中的商品 { name, level, price, slot }；null 表示用第一把 1 级
  this.selected = null;

  // 已经刷新过几次，用来算刷新价
  this.refreshCount = 0;

  // 开局把商店卡槽填满
  this.fillShop();
}

// 读一张表，出错时打日志并返回空数组
function safeLoad(path, label) {
  if (!path) return [];
  try {
    return Records.load(path);
  } catch (err) {
    console.error('[battle] ' + label + '表读取失败：' + err.message);
    return [];
  }
}

// 创建一局
function create(deps) {
  return new Battle(deps);
}

/* ---------------- 武器 ---------------- */

// 所有武器名字（去重，按表里的顺序）
// 返回 ['arrow', 'axe', ...]
Battle.prototype.weaponNames = function () {
  const out = [];
  for (let i = 0; i < this.weaponDefs.length; i++) {
    const n = this.weaponDefs[i].name;
    if (out.indexOf(n) < 0) out.push(n);
  }
  return out;
};

// 取某个武器某个等级的定义
// name - 武器名
// level - 等级，从 1 开始
// 返回武器表里的一行，找不到返回 null
Battle.prototype.weaponDef = function (name, level) {
  for (let i = 0; i < this.weaponDefs.length; i++) {
    const d = this.weaponDefs[i];
    if (d.name === name && Number(d.level) === Number(level)) return d;
  }
  return null;
};

// 往格子放武器：空格直接放，同名同等级就合成升一级
// cell - Board 里的 Cell 对象
// sel - 选中的商品 { name, level, price, slot }；不传就用第一把 1 级
// 返回 true 表示放上了
Battle.prototype.placeWeapon = function (cell, sel) {
  if (!cell) return false;

  const item = sel || this.defaultItem();
  if (!item) return false;

  const maxLevel = this.tpl.maxLevel || 4;
  let targetLevel;

  if (cell.card) {
    // 合成：必须同名同等级，且没满级
    if (cell.card.name !== item.name) return false;
    if (cell.card.level !== item.level) return false;
    if (cell.card.level >= maxLevel) return false;
    targetLevel = cell.card.level + 1;
  } else {
    targetLevel = item.level;
  }

  const def = this.weaponDef(item.name, targetLevel);
  if (!def) {
    console.warn('[battle] 武器表里没有 ' + item.name + ' 的 ' + targetLevel + ' 级');
    return false;
  }

  const price = item.price || 0;
  if (this.coins < price) {
    console.log('[battle] 银币不够：要 ' + price + '，现有 ' + this.coins);
    return false;
  }

  this.coins -= price;
  cell.card = { name: item.name, level: targetLevel, def: def };
  cell.lastFire = -99999;

  // 商品从卡槽里拿走
  if (item.slot) item.slot.sold = true;
  else this._consumeSlot(item.name);

  // 放牌音效
  if (this.onPlace) this.onPlace(cell);

  // 抽奖拿了一张：剩下两张作废，回到宝箱界面
  if (this.gacha.phase === 'result') this._backToChests();

  return true;
};

// 没选中商品时的默认项：第一把武器的 1 级
// 返回 { name, level, price, slot } 或 null
Battle.prototype.defaultItem = function () {
  const name = this.weaponNames()[0];
  if (!name) return null;

  const def = this.weaponDef(name, 1);
  if (!def) return null;

  return { name: name, level: 1, price: def.cost || 0, slot: null };
};

// 选中商店里的某个卡槽
// slot - Shop 的槽位对象
// 返回选中的商品，槽位空了则返回 null
Battle.prototype.selectSlot = function (slot) {
  if (!slot || slot.sold || !slot.weapon) {
    this.selected = null;
    return null;
  }

  this.selected = {
    name: slot.weapon.name,
    level: slot.level || Number(slot.weapon.level) || 1,
    price: slot.price || 0,
    slot: slot,
  };
  return this.selected;
};

/* ---------------- 商店 ---------------- */

// 按权重随机挑一把武器名
Battle.prototype._pickWeapon = function () {
  const names = this.weaponNames();
  if (!names.length) return null;

  const w = this.tpl.weaponWeights || {};
  let total = 0;
  for (let i = 0; i < names.length; i++) total += w[names[i]] || 1;
  if (total <= 0) return names[0];

  let r = Math.random() * total;
  for (let i = 0; i < names.length; i++) {
    r -= w[names[i]] || 1;
    if (r <= 0) return names[i];
  }
  return names[names.length - 1];
};

// 按棋盘上现有的卡算「商店等级权重」
// 规则：
//   1 级永远 100（保证低级卡始终最高）
//   每有 1 张 N 级卡，就给 N 级加一点权重（逐级递减，见 levelUnlockRate）
//   5 级永远不刷（只能靠合成 / 抽奖）
// 返回长度 5 的权重数组
Battle.prototype.shopLevelWeights = function () {
  const tpl = this.tpl;
  const rate = tpl.levelUnlockRate || [0, 4, 3, 2, 1];
  const cap = tpl.levelWeightCap == null ? 80 : tpl.levelWeightCap;

  // 数一下棋盘上各等级各有几张
  const counts = [0, 0, 0, 0, 0];
  if (this.board && this.board.cells) {
    for (let i = 0; i < this.board.cells.length; i++) {
      const card = this.board.cells[i].card;
      if (!card) continue;
      const lv = card.level;
      if (lv >= 1 && lv <= 5) counts[lv - 1] += 1;
    }
  }

  const w = [100, 0, 0, 0, 0];

  // 2~4 级：按棋盘数量解锁，且不能超过上限（保证 1 级权重始终最高）
  for (let lv = 2; lv <= 4; lv++) {
    w[lv - 1] = Math.min(cap, counts[lv - 1] * (rate[lv - 1] || 0));
  }

  // 5 级：永远不刷
  w[4] = 0;

  return w;
};

// 按权重随机挑一个等级，返回 1~maxLevel
Battle.prototype._pickLevel = function () {
  const weights = this.tpl.levelWeights || [70, 25, 5, 0];
  const max = Math.min(this.tpl.maxLevel || 4, weights.length);

  let total = 0;
  for (let i = 0; i < max; i++) total += weights[i] || 0;
  if (total <= 0) return 1;

  let r = Math.random() * total;
  for (let i = 0; i < max; i++) {
    r -= weights[i] || 0;
    if (r <= 0) return i + 1;
  }
  return 1;
};

// 商店里卖这个等级要多少钱：1 级按表价，2 级以上加价
// def - 武器表里的一行
// 返回价格，单位银币
Battle.prototype.shopPrice = function (def) {
  if (!def) return 0;

  const base = def.cost || 0;
  if (Number(def.level) <= 1) return base;

  const mul = this.tpl.buyMarkup == null ? 1.2 : this.tpl.buyMarkup;
  return Math.round(base * mul);
};

// 把商店卡槽填满：随机武器 + 随机等级
Battle.prototype.fillShop = function () {
  const shop = this.shop;
  if (!shop || !shop.slots || !this.weaponNames().length) return;

  for (let i = 0; i < shop.slots.length; i++) {
    const name = this._pickWeapon();
    const level = this._pickLevelBy(this.shopLevelWeights());
    const def = this.weaponDef(name, level);

    shop.slots[i].weapon = def;
    shop.slots[i].level = def ? Number(def.level) : 1;
    shop.slots[i].price = this.shopPrice(def);
    shop.slots[i].sold = false;
  }
};

// 当前刷新价格：第一次 base，每刷一次涨 step
// 返回价格，单位银币
Battle.prototype.refreshPrice = function () {
  const base = this.tpl.refreshCostBase == null ? 15 : this.tpl.refreshCostBase;
  const step = this.tpl.refreshCostStep == null ? 1 : this.tpl.refreshCostStep;
  return base + this.refreshCount * step;
};

// 刷新商店：花银币重新随机卡槽
// 返回 true 表示刷新成功
Battle.prototype.refreshShop = function () {
  const cost = this.refreshPrice();

  if (this.coins < cost) {
    console.log('[battle] 刷新要 ' + cost + ' 银币，现有 ' + this.coins);
    return false;
  }

  this.coins -= cost;
  this.refreshCount += 1;
  this.selected = null;
  this.fillShop();
  return true;
};

// 把一个槽位标成已卖（没有指定槽位时，按武器名找第一个）
// weaponName - 武器名
Battle.prototype._consumeSlot = function (weaponName) {
  const shop = this.shop;
  if (!shop || !shop.slots) return;

  for (let i = 0; i < shop.slots.length; i++) {
    const slot = shop.slots[i];
    if (!slot.sold && slot.weapon && slot.weapon.name === weaponName) {
      slot.sold = true;
      return;
    }
  }
};

/* ---------------- 波次 ---------------- */

// 按波次号生成怪物计划（数量、种类、血量加成全自动）
// n - 第几波，从 1 开始
// 返回 [{ rec, hpMul }, ...]
Battle.prototype.buildWave = function (n) {
  const tpl = this.tpl;

  const normals = this.monsterRecs.filter((r) => (r.kind || 'normal') === 'normal');
  const elites = this.monsterRecs.filter((r) => r.kind === 'elite');
  const bosses = this.monsterRecs.filter((r) => r.kind === 'boss');

  if (!normals.length && !elites.length && !bosses.length) return [];

  // 血量倍率：每波累乘
  const hpMul = Math.pow(tpl.hpGrowth || 1.15, n - 1);

  // 数量：第 1 波 waveBase 只，之后每波加 waveAdd
  const base = tpl.waveBase == null ? 3 : tpl.waveBase;
  const add = tpl.waveAdd == null ? 1.4 : tpl.waveAdd;
  const count = Math.max(1, Math.round(base + (n - 1) * add));

  const plan = [];
  for (let i = 0; i < count; i++) {
    // 精英：到指定波数后，每三只里换一只
    const useElite = elites.length && n >= (tpl.eliteFrom || 3) && i % 3 === 2;
    const pool = useElite ? elites : normals.length ? normals : elites;
    const rec = pool[Math.floor(Math.random() * pool.length)];
    if (rec) plan.push({ rec: rec, hpMul: hpMul });
  }

  // 首领：每 bossEvery 波来一只
  if (bosses.length && tpl.bossEvery && n % tpl.bossEvery === 0) {
    plan.push({ rec: bosses[0], hpMul: hpMul });
  }

  return plan;
};

// 开始下一波
// 返回 true 表示真的开始了
Battle.prototype.startWave = function () {
  if (this.state !== 'build') return false;

  // 抽奖没结束就开打：先把卡槽恢复
  if (this.gacha.phase !== 'off') this.exitGacha();

  const n = this.wave + 1;
  const plan = this.buildWave(n);

  if (!plan.length) {
    console.warn('[battle] 怪物表是空的，开不了波次');
    return false;
  }

  this.wave = n;
  this.state = 'battle';
  this._plan = plan;
  this._spawnTimer = 0;

  // 生成间隔：波次越高越密，但不小于 400ms
  this._gapMs = Math.max(400, 1400 - (n - 1) * 90);

  if (this.onWaveStart) this.onWaveStart(n, plan.length);
  return true;
};

// 在屏幕四边随机挑一点当出生位置
Battle.prototype._spawnPoint = function () {
  const m = this.tpl.spawnMargin || 0;
  const side = Math.floor(Math.random() * 4);
  const w = this.width;
  const h = this.height;

  if (side === 0) return { x: Math.random() * w, y: -m };
  if (side === 1) return { x: w + m, y: Math.random() * h };
  if (side === 2) return { x: Math.random() * w, y: h + m };
  return { x: -m, y: Math.random() * h };
};

// 从计划里取一只生成
Battle.prototype._spawnOne = function () {
  const item = this._plan.shift();
  if (!item) return;

  const p = this._spawnPoint();
  this.monsters.push(new Monster(item.rec, p.x, p.y, this.cx, this.cy, item.hpMul));

  // 第一只 BOSS 出现时记下时间，横幅据此播抖动 + 淡出
  if (item.rec.kind === 'boss' && this.bossBannerAt < 0) {
    this.bossBannerAt = this._time;
  }
};

/* ---------------- 开火 ---------------- */

// 卖掉格子上的卡，返还表价的 80%
// def - 卡牌表里的一行
// 返回能卖多少银币
Battle.prototype.sellPrice = function (def) {
  if (!def) return 0;
  const ratio = this.tpl.sellRatio == null ? 0.8 : this.tpl.sellRatio;
  return Math.round((def.cost || 0) * ratio);
};

// 卖掉格子上的卡
// cell - 有卡的格子
// 返回实际得到的银币，没卖成返回 0
Battle.prototype.sellCard = function (cell) {
  if (!cell || !cell.card) return 0;

  const price = this.sellPrice(cell.card.def);
  this.coins += price;
  if (this.onCoin) this.onCoin(price);
  cell.card = null;

  // 卖的是棋盘上的卡，和抽奖的免费卡无关，不推进抽奖状态
  return price;
};

// 把棋盘上的武器移到另一格；同名同等级就合成升级
// fromCell - 被拖走的格子
// toCell - 放下的格子
// 返回 true 表示挪成功 / 合成成功
Battle.prototype.moveWeapon = function (fromCell, toCell) {
  if (!fromCell || !toCell) return false;
  if (fromCell === toCell) return false;
  if (!fromCell.card) return false;

  const src = fromCell.card;

  // 目标空格：直接搬过去
  if (!toCell.card) {
    toCell.card = src;
    toCell.lastFire = -99999;
    fromCell.card = null;

    // 挪动也算「放到格子上」，音效统一走这个钩子
    if (this.onPlace) this.onPlace(toCell);
    return true;
  }

  // 目标有武器：必须同名同等级才能合成
  if (toCell.card.name !== src.name) return false;
  if (toCell.card.level !== src.level) return false;

  const maxLevel = this.tpl.maxLevel || 4;
  if (toCell.card.level >= maxLevel) return false;

  const lv = src.level + 1;
  const def = this.weaponDef(src.name, lv);
  if (!def) return false;

  toCell.card = { name: src.name, level: lv, def: def };
  toCell.lastFire = -99999;
  fromCell.card = null;

  // 合成成功也响一声，和放牌用同一个音效
  if (this.onPlace) this.onPlace(toCell);
  return true;
};

// 所有活着的怪，按到某点的距离从近到远排
// x, y - 参照点
// 返回 Monster 数组
Battle.prototype._monstersByDistance = function (x, y) {
  const list = this.monsters.filter((m) => m.alive);

  list.sort(function (a, b2) {
    const da = (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y);
    const db = (b2.x - x) * (b2.x - x) + (b2.y - y) * (b2.y - y);
    return da - db;
  });

  return list;
};

// 受击反馈：白闪 + 击退
// m - 怪物
// dx, dy - 推力方向（不必是单位向量）
Battle.prototype._hitFeedback = function (m, dx, dy) {
  if (!m) return;

  // 白闪：只在没闪的时候重新点亮，避免高频率命中变「光污染」
  if (m.flashT <= 0) m.flashT = 70;

  // 击退：位移很小，并且会被衰减拉回
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const push = 5;
  m.kx += (dx / len) * push;
  m.ky += (dy / len) * push;

  // 限制最大偏移，避免被推飞
  const max = 10;
  if (m.kx > max) m.kx = max;
  if (m.kx < -max) m.kx = -max;
  if (m.ky > max) m.ky = max;
  if (m.ky < -max) m.ky = -max;
};

// 从某点看向最近怪物的角度（给画图用：子弹要转过去对准）
// x, y - 参照点
// 返回弧度值，没有目标时返回 null
Battle.prototype.aimAt = function (x, y) {
  const m = this._nearestMonster(x, y);
  if (!m) return null;
  return Math.atan2(m.y - y, m.x - x);
};

// 找离某点最近的怪物
// x, y - 参照点
// 返回 Monster 或 null
Battle.prototype._nearestMonster = function (x, y) {
  let best = null;
  let bestD = Infinity;

  for (let i = 0; i < this.monsters.length; i++) {
    const m = this.monsters[i];
    if (!m.alive) continue;

    // 屏幕外的也算目标：一开始波就能开打，不用等怪走进来
    const d = (m.x - x) * (m.x - x) + (m.y - y) * (m.y - y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
};

// 某个点是否还在屏幕内（考虑画面缩放）
// p - 任意带 x / y 的对象
// margin - 允许超出屏幕多少 px
// 返回 true 表示还看得见
Battle.prototype._inView = function (p, margin) {
  const z = this.viewZoom || 1;
  const halfW = this.width / (2 * z);
  const halfH = this.height / (2 * z);
  const m = margin || 0;

  return (
    p.x >= this.campfire.x - halfW - m &&
    p.x <= this.campfire.x + halfW + m &&
    p.y >= this.campfire.y - halfH - m &&
    p.y <= this.campfire.y + halfH + m
  );
};

// 处理一只怪被打死：给钱、叫音效
// m - Monster 对象
Battle.prototype._killMonster = function (m) {
  m.alive = false;

  // 击杀奖励：基础值 + 波次加成（第 n 波就多 n-1）
  const base = m.rec.coins || 0;
  const bonus = Math.max(0, this.wave - 1);
  const reward = base > 0 ? base + bonus : 0;

  if (reward) this.coins += reward;

  // 带上坐标：外面可以据此在死亡位置播爆炸特效
  if (this.onKill) this.onKill(m.rec, m.x, m.y);
};

// 从某个格子朝最近的怪物发一轮子弹
// cell - 有武器的格子
// 返回本次发了几发
Battle.prototype._fireFrom = function (cell) {
  const card = cell.card;
  if (!card || !card.def) return 0;

  const def = card.def;

  // 功能卡不发射
  if (def.type && def.type !== 'weapon') return 0;
  const cx = cell.x + cell.w / 2;
  const cy = cell.y + cell.h / 2;

  const target = this._nearestMonster(cx, cy);
  if (!target) return 0;   // 屏幕上没怪就不开火

  // 同一个格子按武器自己的 cdMs 控节奏，站着也会继续打
  if (this._time - (cell.lastFire || -99999) < (def.cdMs || 0)) return 0;

  // 这一级一次发几发
  const shots = Math.max(1, def.shots || 1);

  // 旋刃：一起生成，每把朝不同怪（最近的、第二近的……）
  if (def.kind === 'spin') {
    const targets = this._monstersByDistance(cx, cy);
    if (!targets.length) return 0;

    for (let i = 0; i < shots; i++) {
      this._shotQueue.push({
        def: def,
        x: cx,
        y: cy,
        target: targets[i % targets.length],
        at: this._time,
        ring: cell.w * 0.16,
        index: i,
        total: shots,
      });
    }

    cell.lastFire = this._time;
    return shots;
  }

  // 其他武器：排进队列按间隔陆续发
  const gap = this.tpl.shotGapMs || 60;

  for (let i = 0; i < shots; i++) {
    this._shotQueue.push({
      def: def,
      x: cx,
      y: cy,
      target: target,
      at: this._time + i * gap,
      ring: cell.w * 0.16,
      index: i,
      total: shots,
    });
  }

  cell.lastFire = this._time;

  return shots;
};

// 把到时间的待发射子弹真的发出去
// 一发一个间隔，看起来就是连续的
Battle.prototype._flushShots = function () {
  if (!this._shotQueue.length) return;

  const keep = [];
  for (let i = 0; i < this._shotQueue.length; i++) {
    const s = this._shotQueue[i];

    // 还没到时间，留到下一帧
    if (s.at > this._time) {
      keep.push(s);
      continue;
    }

    // 目标已经死了，这一发就不发了
    if (!s.target || !s.target.alive) continue;

    const a = (Math.PI * 2 * s.index) / Math.max(1, s.total);

    // 旋刃：每个朝一个方向直飞（不追踪），边飞边转边变大
    if (s.def.kind === 'spin') {
      const baseA = s.target
        ? Math.atan2(s.target.y - s.y, s.target.x - s.x)
        : -Math.PI / 2;
      const dir = baseA + a;

      const sb = new Bullet(s.def, s.x, s.y, null, 0, 0);
      sb.spin = true;
      sb.vx = Math.cos(dir);
      sb.vy = Math.sin(dir);
      this.bullets.push(sb);

      this.shotCount += 1;

      // 带上出水口坐标：外面可以据此在发射点播特效
      if (this.onShoot) this.onShoot(s.def, s.x, s.y);
      continue;
    }

    // 普通子弹：围绕中心错开
    const ox = Math.cos(a) * s.ring;
    const oy = Math.sin(a) * s.ring;
    const tx = Math.cos(a) * (this.tpl.hitRadius || 20) * 0.6;
    const ty = Math.sin(a) * (this.tpl.hitRadius || 20) * 0.6;

    this.bullets.push(new Bullet(s.def, s.x + ox, s.y + oy, s.target, tx, ty));
    this.shotCount += 1;

    // 每真正飞出一发就叫一声，多发就是连续响
    if (this.onShoot) this.onShoot(s.def, s.x + ox, s.y + oy);
  }

  this._shotQueue = keep;
};

/* ---------------- 主循环 ---------------- */

// 推进一帧
// dt - 距上一帧的毫秒数
Battle.prototype.update = function (dt) {
  this._time += dt;

  // 速度卡倒计时：不管在布阵还是战斗中都要走，否则波次结束速度会卡住
  if (this.speedBoost.left > 0) {
    this.speedBoost.left -= dt;
    if (this.speedBoost.left <= 0) {
      this.speedBoost.left = 0;
      this.speedBoost.mul = 1;
    }
  }
  if (this.player) this.player.speedMul = this.speedBoost.mul;

  // 豹子提示：停 2 秒后回到宝箱界面
  if (this.gacha.phase === 'jackpot') {
    this.gacha.jackpotT -= dt;
    if (this.gacha.jackpotT <= 0) {
      this.gacha.jackpotT = 0;
      this.gacha.phase = 'chests';
      this.gacha.results = [null, null, null];
    }
  }

  // 抽奖滚动：布阵阶段也在跑
  if (this.gacha.phase === 'rolling') {
    this.gacha.t += dt;
    this.gacha.tick += dt;

    // 每 70ms 换一次预览图，看起来就像在转
    if (this.gacha.tick >= 70) {
      this.gacha.tick = 0;
      this.gacha.preview = [
        this._randomCard(),
        this._randomCard(),
        this._randomCard(),
      ];
    }

    if (this.gacha.t >= this.gacha.dur) this._finishRoll();
  }

  // 人物踏进一个格子：先叫一声（走路音效），再干别的
  if (this.player && this.player.entered && this.onStep) this.onStep();

  // 爱心脉动倒计时
  if (this.hpPulseT > 0) this.hpPulseT -= dt;

  // 只有战斗中才推进一切；布阵和结束都直接返回
  if (this.state !== 'battle') return;

  // 1. 人物所在格子：武器开火，功能卡触发效果
  if (this.player && this.player.current) {
    const cell = this.player.current;

    if (cell && cell.card && cell.card.def) {
      const def = cell.card.def;

      if (def.type === 'heal') {
        // 加耐久：可以重复触发，但每格有自己的冷却，不会每帧都加
        const cd = this.tpl.healCdMs == null ? 1500 : this.tpl.healCdMs;

        if (this._time - (cell.lastHeal || -99999) >= cd) {
          cell.lastHeal = this._time;
          this.hp += def.heal || 0;
          this.fireNote = '耐久 +' + (def.heal || 0);
        }
      } else if (def.type === 'speed') {
        // 加速：每张卡有自己的冷却；不叠加，但遇到更高的倍率就刷新时间和倍率
        const cd = this.tpl.speedCdMs == null ? 2000 : this.tpl.speedCdMs;
        const mul = def.speedMul || 1;
        const ready = this._time - (cell.lastSpeed || -99999) >= cd;

        if (ready && (this.speedBoost.left <= 0 || mul > this.speedBoost.mul)) {
          cell.lastSpeed = this._time;
          this.speedBoost.mul = mul;
          this.speedBoost.left = def.durationMs || 3000;
          this.fireNote = '加速 ×' + mul;
        }
      } else {
        const n = this._fireFrom(cell);
        if (n) this.fireNote = '发射 ' + n;
        else this.fireNote = '无目标';
      }
    } else {
      this.fireNote = '无卡牌';
    }
  }

  // 速度加成倒计时已经统一放到 update 开头了，这里不再重复

  // 1. 把到时间的子弹发出去（多发就是这样一发一发出来的）
  this._flushShots();

  // 2. 按间隔生成
  if (this._plan.length) {
    this._spawnTimer -= dt;
    if (this._spawnTimer <= 0) {
      this._spawnOne();
      this._spawnTimer = this._gapMs;
    }
  }

  // 2. 怪物朝篝火走；走到旁边就停下，按间隔持续攻击
  for (let i = 0; i < this.monsters.length; i++) {
    const m = this.monsters[i];
    if (!m.alive) continue;

    // 动画计时：走和打的循环都靠它
    m.animT += dt;

    // 受击反馈衰减
    if (m.flashT > 0) m.flashT -= dt;
    m.kx *= 0.86;
    m.ky *= 0.86;
    if (Math.abs(m.kx) < 0.3) m.kx = 0;
    if (Math.abs(m.ky) < 0.3) m.ky = 0;

    const dx = m.tx - m.x;
    const dy = m.ty - m.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;

    // 进到篝火攻击范围，停下开打
    if (len <= this.campfire.r) m.attacking = true;

    if (m.attacking) {
      m.atkTimer -= dt;
      if (m.atkTimer <= 0) {
        m.atkTimer = m.rec.atkCd || 1000;
        this.hp -= m.rec.damage || 0;
        this.hpPulseT = 260;   // 爱心蹦一下

        if (this.onCampfireHit) this.onCampfireHit(m.rec);

        if (this.hp <= 0) {
          this.hp = 0;
          this.state = 'over';
          this.bullets = [];
          this._shotQueue = [];
          if (this.onOver) this.onOver();
          return;
        }
      }

      // 攻击中不再移动
      continue;
    }

    const speedMul = Math.pow(this.tpl.speedGrowth || 1, this.wave - 1);

    // BOSS 走得慢：体型大 + 慢速，压迫感才出来
    const kindMul = m.rec.kind === 'boss' ? (this.tpl.bossSpeedMul == null ? 0.55 : this.tpl.bossSpeedMul) : 1;

    const step = (m.rec.speed || 0) * speedMul * kindMul * (dt / 1000);

    m.x += (dx / len) * step;
    m.y += (dy / len) * step;
  }

  // 3. 子弹：目标活着就追踪，目标死了就按最后方向直飞
  const hitR = this.tpl.hitRadius || 20;
  const lifeMs = this.tpl.bulletLifeMs || 6000;
  const outMargin = hitR * 3;

  for (let i = 0; i < this.bullets.length; i++) {
    const b = this.bullets[i];
    if (!b.alive) continue;

    const step = (b.def.bulletSpd || 0) * (dt / 1000);

    // 旋刃：先在格子上蓄力变大，蓄满后才飞出去，碰到谁打谁（范围伤害）
    if (b.spin) {
      b.life += dt;

      const growMax = b.def.grow || 2;
      const charge = this.tpl.spinChargeMs == null ? 1000 : this.tpl.spinChargeMs;
      const spinSpd = b.def.spinSpd || 6;

      // 蓄力阶段：原地不动，只变大 + 转得快一点
      if (b.life < charge) {
        const p = Math.min(1, b.life / charge);
        b.growScale = 1 + p * (growMax - 1);
        b.spinAngle += spinSpd * 1.6 * (dt / 1000);

        // 蓄力时不出伤、不移动
        b.alive = b.alive && b.life <= lifeMs;
        continue;
      }

      // 起飞：满尺寸直飞，继续自转
      b.growScale = growMax;
      b.spinAngle += spinSpd * (dt / 1000);

      b.x += b.vx * step;
      b.y += b.vy * step;

      const radius = (b.def.radius || 40) * b.growScale;

      // 怪物身体也算进判定范围：中心附近碰到就算碰到，不用刃尖贴上去
      const bodyR = (this.board ? this.board.cellW : 80) * (this.tpl.monsterSizeRatio || 0.5) / 2;
      const reach = radius + bodyR;

      // 伤害频率 = f(转速)：转得越快，同一只怪挨打越密
      // 4200 / spinSpd → 转速 7 时是 600ms，转速 14 时是 300ms
      const hitCd = 4200 / (b.def.spinSpd || 6);

      for (let k = 0; k < this.monsters.length; k++) {
        const m = this.monsters[k];
        if (!m.alive) continue;

        const mdx = m.x - b.x;
        const mdy = m.y - b.y;
        if (mdx * mdx + mdy * mdy > reach * reach) continue;

        // 只查「这把刃」对这只怪的记录
        let rec = null;
        for (let q = 0; q < b.hitAt.length; q++) {
          if (b.hitAt[q].m === m) { rec = b.hitAt[q]; break; }
        }

        if (rec && this._time - rec.at < hitCd) continue;

        if (!rec) {
          rec = { m: m, at: 0 };
          b.hitAt.push(rec);
        }
        rec.at = this._time;

        m.hp -= b.def.damage || 0;
        this.hitCount += 1;

        // 受击反馈：从刃中心朝怪的方向推
        this._hitFeedback(m, mdx, mdy);

        if (this.onHit) this.onHit(m.x, m.y);

        if (m.hp <= 0) this._killMonster(m);
      }

      // 出界 / 超时回收（下面统一处理）
      b.alive = b.alive && b.life <= lifeMs;
      if (!this._inView(b, outMargin)) b.alive = false;
      continue;
    }

    const t = b.target;

    if (t && t.alive) {
      // 追踪：每帧修正方向
      const dx = t.x + b.ox - b.x;
      const dy = t.y + b.oy - b.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;

      b.vx = dx / len;
      b.vy = dy / len;
      b.x += b.vx * step;
      b.y += b.vy * step;

      // 命中
      if (len <= hitR + step) {
        t.hp -= b.def.damage || 0;
        this.hitCount += 1;
        b.alive = false;

        // 受击反馈：白闪 + 沿子弹方向轻推一下
        this._hitFeedback(t, b.vx, b.vy);

        if (this.onHit) this.onHit(t.x, t.y);

        if (t.hp <= 0) {
          t.alive = false;

          // 击杀奖励：基础值 + 波次加成（第 n 波就多 n-1）
          const base = t.rec.coins || 0;
          const bonus = Math.max(0, this.wave - 1);
          const reward = base > 0 ? base + bonus : 0;
          // 击杀奖励只加钱，不叫音效（和阵亡声叠在一起太吵）
          if (reward) this.coins += reward;

          if (this.onKill) this.onKill(t.rec, t.x, t.y);
        }
      }
    } else {
      // 目标没了：保持最后的方向直飞，不消失
      b.x += b.vx * step;
      b.y += b.vy * step;
    }

    b.life += dt;
    if (b.life > lifeMs) {
      b.alive = false;
      continue;
    }

    // 飞出「屏幕」才回收。
    // 注意：战斗时画面被缩放（viewZoom），世界坐标的边界不等于屏幕边界，
    // 直接用 width/height 会导致子弹在屏幕边缘还没到头就被回收，看起来像钻进地里。
    const z = this.viewZoom || 1;
    const halfW = this.width / (2 * z);
    const halfH = this.height / (2 * z);
    const left = this.campfire.x - halfW - outMargin;
    const right = this.campfire.x + halfW + outMargin;
    const top = this.campfire.y - halfH - outMargin;
    const bottom = this.campfire.y + halfH + outMargin;

    if (b.x < left || b.x > right || b.y < top || b.y > bottom) {
      b.alive = false;
    }
  }

  // 4. 清掉死掉的
  this.monsters = this.monsters.filter((m) => m.alive);
  this.bullets = this.bullets.filter((b) => b.alive);

  // 5. 这一波打完了：发通关奖励、刷新商店、回到布阵
  if (!this._plan.length && this.monsters.length === 0) {
    this.state = 'build';
    this.bullets = [];
    this._shotQueue = [];
    this.speedBoost.mul = 1;      // 波次结束速度恢复原样
    this.speedBoost.left = 0;
    if (this.player) this.player.speedMul = 1;

    // 通关奖励：第 1 波 10、第 2 波 11、第 3 波 12……
    const base = this.tpl.waveClearBase == null ? 10 : this.tpl.waveClearBase;
    const bonus = base + Math.max(0, this.wave - 1);

    this.coins += bonus;
    this.lastWaveBonus = bonus;
    if (this.onCoin) this.onCoin(bonus);   // 这一声不会和别的叠一起

    this.fillShop();          // 每波结束免费补满卡槽
    if (this.onWaveEnd) this.onWaveEnd(this.wave, bonus);
  }
};

// 重新开始一局：清空棋盘上的武器，数值和波次全部回到开局
Battle.prototype.restart = function () {
  this.coins = this.tpl.coins || 0;
  this.hp = this.tpl.cellHp || 0;
  this.wave = 0;
  this.state = 'build';

  this.monsters = [];
  this.bullets = [];
  this._plan = [];
  this._shotQueue = [];
  this._spawnTimer = 0;
  this._time = 0;

  this.refreshCount = 0;
  this.selected = null;
  this.speedBoost = { mul: 1, left: 0 };

  this.bossBannerAt = -1;

  this.gacha.phase = 'off';
  this.gacha.saved = null;
  this.gacha.tier = -1;
  this.gacha.t = 0;
  if (this.player) this.player.speedMul = 1;

  // 棋盘上的武器全部清掉
  if (this.board && this.board.cells) {
    for (let i = 0; i < this.board.cells.length; i++) {
      this.board.cells[i].card = null;
    }
  }

  this.fillShop();
};

/* ---------------- 抽奖 ---------------- */

// 按权重挑一个等级
// weights - 1~4 级的权重数组
// 返回 1~maxLevel
Battle.prototype._pickLevelBy = function (weights) {
  const max = Math.min(this.tpl.maxLevel || 4, weights.length);
  let total = 0;
  for (let i = 0; i < max; i++) total += weights[i] || 0;
  if (total <= 0) return 1;

  let r = Math.random() * total;
  for (let i = 0; i < max; i++) {
    r -= weights[i] || 0;
    if (r <= 0) return i + 1;
  }
  return 1;
};

// 随机一张卡（滚动动画用）
Battle.prototype._randomCard = function () {
  const names = this.weaponNames();
  if (!names.length) return null;

  const name = names[Math.floor(Math.random() * names.length)];
  const level = 1 + Math.floor(Math.random() * (this.tpl.maxLevel || 4));
  return this.weaponDef(name, level);
};

// 按宝箱的奖池抽三张
// chest - 配置里的宝箱 { name, price, weights }
// 返回 [def, def, def]
Battle.prototype._rollChest = function (chest) {
  const out = [];
  const names = this.weaponNames();
  const weights = chest.weights || [70, 25, 5, 0];

  for (let i = 0; i < 3; i++) {
    if (!names.length) { out.push(null); continue; }
    const name = names[Math.floor(Math.random() * names.length)];
    out.push(this.weaponDef(name, this._pickLevelBy(weights)));
  }
  return out;
};

// 进入选宝箱：把三个槽位换成宝箱，并备份原卡槽
Battle.prototype.enterChestSelect = function () {
  if (this.gacha.phase !== 'off') return false;
  if (this.state !== 'build') return false;

  const shop = this.shop;
  if (!shop || !shop.slots) return false;

  // 备份
  this.gacha.saved = [];
  for (let i = 0; i < shop.slots.length; i++) {
    const s = shop.slots[i];
    this.gacha.saved.push({ weapon: s.weapon, level: s.level, price: s.price, sold: s.sold });
  }

  // 换成宝箱
  for (let i = 0; i < shop.slots.length; i++) {
    const s = shop.slots[i];
    s.weapon = null;
    s.level = 0;
    s.price = 0;
    s.sold = false;
    s.chest = i;
  }

  this.gacha.phase = 'chests';
  return true;
};

// 退出抽奖，恢复抽奖前的卡槽
Battle.prototype.exitGacha = function () {
  const shop = this.shop;
  const saved = this.gacha.saved;

  if (shop && shop.slots && saved) {
    for (let i = 0; i < shop.slots.length; i++) {
      const s = shop.slots[i];
      const b = saved[i];
      if (!b) continue;
      s.weapon = b.weapon;
      s.level = b.level;
      s.price = b.price;
      s.sold = b.sold;
      s.chest = -1;
    }
  }

  this.gacha.saved = null;
  this.gacha.phase = 'off';
  this.gacha.tier = -1;
  this.gacha.t = 0;
};

// 买一个宝箱并开始滚动
// index - 第几个宝箱（对应槽位）
// 返回 true 表示开始滚了
Battle.prototype.buyChest = function (index) {
  if (this.gacha.phase !== 'chests') return false;

  const chests = this.tpl.chests || [];
  const chest = chests[index];
  if (!chest) return false;

  if (this.coins < (chest.price || 0)) {
    console.log('[battle] 银币不够开宝箱：要 ' + chest.price + '，现有 ' + this.coins);
    return false;
  }

  this.coins -= chest.price || 0;
  this.gacha.tier = index;
  this.gacha.phase = 'rolling';
  this.gacha.t = 0;
  this.gacha.tick = 0;
  this.gacha.preview = [this._randomCard(), this._randomCard(), this._randomCard()];
  this.gacha.results = this._rollChest(chest);
  return true;
};

// 滚动结束：结果放进槽位，价格归零
Battle.prototype._finishRoll = function () {
  const shop = this.shop;
  if (!shop || !shop.slots) return;

  const r = this.gacha.results;

  // 豹子：三张完全一样（同名同等级）→ 不给卡，直接返银币
  const triple =
    r[0] && r[1] && r[2] &&
    r[0].name === r[1].name && r[0].name === r[2].name &&
    Number(r[0].level) === Number(r[1].level) &&
    Number(r[0].level) === Number(r[2].level);

  if (triple) {
    const chest = (this.tpl.chests || [])[this.gacha.tier] || {};
    const reward = Math.round((chest.price || 0) * 2);

    this.coins += reward;
    if (this.onCoin) this.onCoin(reward);
    this.gacha.reward = reward;
    this.gacha.jackpotT = 2000;
    this.gacha.phase = 'jackpot';

    // 三张卡都不给，槽位清空
    for (let i = 0; i < shop.slots.length; i++) {
      const s = shop.slots[i];
      s.weapon = null;
      s.level = 0;
      s.price = 0;
      s.sold = false;
    }
    return;
  }

  for (let i = 0; i < shop.slots.length; i++) {
    const s = shop.slots[i];
    const def = this.gacha.results[i] || null;

    s.weapon = def;
    s.level = def ? Number(def.level) : 0;
    s.price = 0;          // 抽到的卡免费
    s.sold = false;
    s.chest = -1;
  }

  this.gacha.phase = 'result';
};

// 拿走一张后：其余两张消失，回到宝箱界面继续抽
Battle.prototype._backToChests = function () {
  const shop = this.shop;

  if (shop && shop.slots) {
    for (let i = 0; i < shop.slots.length; i++) {
      const s = shop.slots[i];
      s.weapon = null;
      s.level = 0;
      s.price = 0;
      s.sold = false;
      s.chest = i;
    }
  }

  this.gacha.results = [null, null, null];
  this.gacha.phase = 'chests';   // 抽奖前的卡槽还留着，点返回才还原
};

// 当前状态快照，给 HUD 用
Battle.prototype.status = function () {
  return {
    coins: this.coins,
    hp: this.hp,
    maxHp: this.tpl.cellHp || 0,
    wave: this.wave,
    state: this.state,
    alive: this.monsters.length,
    shots: this.shotCount,
    hits: this.hitCount,
    note: this.fireNote,
  };
};

module.exports = { create: create, Battle: Battle };
