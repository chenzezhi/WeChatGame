'use strict';

/* ==================== 功能 ====================
 * Fx —— 一次性特效播放器
 *
 * 一张特效合图里有很多小图，名字像 cloud_01 / cloud_hardshadow_02 / ring02。
 * 本模块按「去掉尾号的名字」把它们分成一层层，播放时每一层同时往前走，
 * 叠出来才是完整的爆炸/命中效果。
 *
 * play() 只是把特效排进队列，真正绘制由 battle-view 每帧调 draw() 完成，
 * 所以特效跟着世界缩放走，和怪物子弹在同一坐标系里。
 * ==============================================*/

/* ==================== 用法 ====================
 * const Fx = require('./fx.js');
 * const FX = require('../config/fx.js');
 *
 * Fx.load(FX);                     // 启动时调一次
 * Fx.play('boom', m.x, m.y);       // 在某点播一个特效
 * Fx.update();                     // 每帧推进时间
 * Fx.draw(ctx);                    // 每帧画（在世界坐标系里调）
 * ==============================================*/

/* ==================== 注意 ====================
 * 特效图是懒加载的：第一次 play 某个特效时才去读它的 png/json，
 * 加载完之前实例排队等着，不会报错也不会闪一帧空白。
 *
 * 图片是异步加载的，所以第一只怪死的时候可能还看不到爆炸，
 * 想避免这种「第一次没特效」，就在启动阶段对要用的特效各 play 一次再清空。
 * ==============================================*/

var cocosAtlas = require('./cocos-atlas.js');

// 配置，public/config/fx.js
var conf = null;

// 特效名 -> { map, groups, maxFrames, ready }
var atlasCache = {};

// 正在播放的实例
var list = [];

// 同时最多播多少个特效，超过就先挤掉最早的
var MAX_LIVE = 16;

// 上一帧时间戳，单位毫秒
var lastT = 0;


/* --------------------------------------------------------------------------
 * 加载
 * ------------------------------------------------------------------------ */

// 读入配置，给要用的特效建立图集
// cfg - public/config/fx.js
function load(cfg) {
  conf = cfg || {};
  var effects = conf.effects || {};

  for (var key in effects) {
    if (!Object.prototype.hasOwnProperty.call(effects, key)) continue;
    prepare(effects[key].name);
  }

  // 额外预加载的合图（不是一次性特效，比如子弹外观）
  var extra = conf.preload || [];
  for (var i = 0; i < extra.length; i++) prepare(extra[i]);
}

// 建立某张特效合图（已建过就直接返回）
// name - 特效文件名，如 '1007lv5_boom'
// 返回缓存记录
function prepare(name) {
  if (!name) return null;
  if (atlasCache[name]) return atlasCache[name];

  var dir = (conf && conf.dir) || 'src/assets/特效/';
  var rec = { map: null, groups: {}, maxFrames: 1, ready: false };
  atlasCache[name] = rec;

  var map = cocosAtlas.create({
    image: dir + name + '.png',
    jsonPath: dir + name + '.json',
    flipY: true,       // 特效合图的 y 是左下角原点，要翻成左上角
  });

  rec.map = map;

  map.onReady(function () {
    buildGroups(rec);
    rec.ready = true;
  });

  map.onError(function (err) {
    console.error('[fx] 特效加载失败 ' + name + '：' + (err && err.message));
  });

  return rec;
}

// 把图集里的帧按「去掉尾号的名字」分组成一层层
// rec - prepare 建立并缓存的记录
function buildGroups(rec) {
  var map = rec.map;
  var groups = {};
  var maxN = 1;

  for (var i = 0; i < map.names.length; i++) {
    var full = map.names[i];
    var split = splitName(full);
    if (!groups[split.base]) groups[split.base] = [];
    groups[split.base].push({ idx: split.idx, frame: map.get(full) });
  }

  for (var base in groups) {
    if (!Object.prototype.hasOwnProperty.call(groups, base)) continue;

    var arr = groups[base];
    arr.sort(function (a, b) { return a.idx - b.idx; });

    // 这一层真正能画的帧
    var frames = [];
    for (var j = 0; j < arr.length; j++) frames.push(arr[j].frame);

    groups[base] = frames;
    if (frames.length > maxN) maxN = frames.length;
  }

  rec.groups = groups;
  rec.maxFrames = maxN;
}

// 把帧名拆成「层名 + 序号」
// name - 图集里的帧名，如 'cloud_hardshadow_03'
// 返回 { base: 'cloud_hardshadow', idx: 3 }
function splitName(name) {
  var m = String(name).match(/^(.*?)(\d+)$/);

  // 没有尾号：整张算第 0 帧
  if (!m) return { base: name, idx: 0 };

  // 有尾号：去掉名字末尾多出来的下划线/横线再当层名
  return { base: m[1].replace(/[_\-\s]+$/, ''), idx: Number(m[2]) };
}


/* --------------------------------------------------------------------------
 * 播放
 * ------------------------------------------------------------------------ */

// 在某点播一个特效
// key - config/fx.js 里 events 的键名，如 'boom'
// x, y - 世界坐标里的中心点，单位 px
// opts - 可选 { scale, alpha }，覆盖配置里的值
// 返回实例对象（可用于中途改位置），配置里没有这个键则返回 null
function play(key, x, y, opts) {
  var e = conf && conf.effects && conf.effects[key];
  if (!e) return null;

  var rec = prepare(e.name);
  if (!rec) return null;

  var o = opts || {};
  var inst = {
    key: key,
    rec: rec,
    x: x || 0,        // 中心 x，单位 px
    y: y || 0,        // 中心 y，单位 px
    t: 0,             // 已播了多久，单位毫秒
    fps: e.fps || 20, // 每秒帧数
    scale: o.scale == null ? (e.scale || 1) : o.scale,
    alpha: o.alpha == null ? (e.alpha == null ? 1 : e.alpha) : o.alpha,
  };

  // 同时最多播 MAX_LIVE 个：刷屏时先挤掉最早的，保证低端机帧率
  if (list.length >= MAX_LIVE) list.shift();
  list.push(inst);
  return inst;
}

// 推进所有实例的时间，播完的移出队列
// 默认按真实时间走；同一帧内重复调用不会重复加时间
function update() {
  var now = Date.now();

  if (!lastT) lastT = now;
  var dt = now - lastT;
  lastT = now;

  // 掉帧保护：卡一下回来别让特效直接跳完
  if (dt > 120) dt = 120;

  for (var i = list.length - 1; i >= 0; i--) {
    var inst = list[i];

    // 图还没加载好，先别计时
    if (!inst.rec.ready) continue;

    inst.t += dt;

    if (inst.t >= durOf(inst)) list.splice(i, 1);
  }
}

// 这个实例总共要播多久
// inst - 实例对象
// 返回毫秒数
function durOf(inst) {
  return (inst.rec.maxFrames / Math.max(1, inst.fps)) * 1000;
}

// 画所有正在播的特效
// ctx - Canvas 2D 上下文，需要在世界坐标（已套好缩放）里调用
function draw(ctx) {
  for (var i = 0; i < list.length; i++) {
    var inst = list[i];
    var rec = inst.rec;

    if (!rec.ready || !rec.map.image) continue;

    var step = Math.floor((inst.t / 1000) * inst.fps);

    ctx.save();
    ctx.globalAlpha = inst.alpha;
    ctx.translate(inst.x, inst.y);
    ctx.scale(inst.scale, inst.scale);

    for (var base in rec.groups) {
      if (!Object.prototype.hasOwnProperty.call(rec.groups, base)) continue;

      var frames = rec.groups[base];
      var f = frames[Math.min(step, frames.length - 1)];
      if (!f || !f.image) continue;

      // 裁剪帧对齐：图层不是以自己中心对齐，而是按裁剪前的原始框对齐
      // offset 是「裁剪块中心相对原始框中心」的偏移，y 向上为正，所以要反号
      var ox = f.offsetX || 0;
      var oy = f.offsetY || 0;

      ctx.drawImage(f.image, f.x, f.y, f.w, f.h, ox - f.w / 2, -oy - f.h / 2, f.w, f.h);
    }

    ctx.restore();
  }
}

// 立刻清空（换关卡 / 重开一局时用）
function clear() {
  list.length = 0;
}

// 取某张特效合图（给「按帧画」的地方用，如子弹外观）
// name - 特效文件名
// 返回 AtlasMap；还没加载完返回 null
function atlas(name) {
  var rec = atlasCache[name];
  if (!rec || !rec.ready) return null;
  return rec.map;
}

module.exports = {
  load: load,
  preload: prepare,
  play: play,
  update: update,
  draw: draw,
  clear: clear,
  atlas: atlas,
};
