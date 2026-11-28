'use strict';

/* ==================== 功能 ====================
 * PlayerView —— 人物的绘制
 *
 * 两种画法，自动选：
 *   1. 有静态立绘（config.sprite）→ 用代码做动作：上下浮动 + 左右摇摆 +
 *      挤压拉伸 + 按朝向翻转。零美术成本，看起来就是在小跑。
 *   2. 没有立绘 → 退回精灵图逐帧动画（roll.png 的 clips）
 *
 * 走的是 Overlay（原生 ctx），层号 10，所以人物永远盖在武器、怪物上面。
 * ==============================================*/

/* ==================== 用法 ====================
 * const PlayerView = require('./player-view.js');
 * const PLAYER = require('../config/player.js');
 *
 * const view = PlayerView.create({ am, board, config: PLAYER });
 * view.player.dir;      // 当前朝向
 * ==============================================*/

/* ==================== 注意 ====================
 * 动作的支点在「脚底」，所以摇摆时是整个人晃，不会绕着腰转。
 * 所有动作参数都在 config/player.js 里，改数字就能调手感。
 * ==============================================*/

const Player = require('./player.js');
const Ticker = require('./ticker.js');
const Overlay = require('./overlay.js');
const World = require('./world.js');
const texture = require('./texture.js');

// 人物所在层：数字越大越在上面
const LAYER = 10;

// 创建人物并挂到绘制流水线上
// options - { am, board, config }
// 返回 { player }，失败返回 null
function create(options) {
  const opt = options || {};
  const am = opt.am;
  const board = opt.board;
  const cfg = opt.config || {};

  if (!board || !board.path || !board.path.length) {
    console.warn('[player] 缺少 board，人物没有创建');
    return null;
  }

  // 1. 读运动数据 → 人物对象
  let data;
  try {
    data = Player.load(cfg.file);
  } catch (err) {
    console.error('[player] 人物数据读取失败：' + err.message);
    return null;
  }

  const player = new Player.Player(data, board.path);
  if (!player.route.length) {
    console.warn('[player] 路线是空的，检查 player.txt 的 route');
    return null;
  }

  // 跳跃时长从配置里补进去（player.txt 只放运动数据）
  if (cfg.jumpMs) player.jumpMs = cfg.jumpMs;

  // 显示高度 = 格子高 × 比例，单位 px
  const showH = board.cellH * (cfg.sizeRatio == null ? 0.8 : cfg.sizeRatio);

  // 2. 静态立绘（没有就退回精灵图）
  let girl = null;
  if (cfg.sprite) {
    texture.load(
      cfg.sprite,
      function (t) {
        girl = t;
        console.log('[player] 立绘 ' + t.width + 'x' + t.height);
      },
      function (err) {
        console.warn('[player] 立绘加载失败，退回精灵图：' + err.message);
      }
    );
  }

  // 3. 精灵图那套（兜底）
  const atlas = am ? am._atlas || am.atlas : null;

  function clipOf(dir) {
    const clips = cfg.clips || {};
    return clips[dir] || clips.down || 'nf1';
  }

  let animTime = 0;
  let curClip = '';

  // 每帧推进
  Ticker.onFrame(function (dt) {
    player.update(dt);

    const clip = clipOf(player.dir);
    if (clip !== curClip) {
      curClip = clip;
      animTime = 0;
    } else {
      animTime += dt;
    }
  });

  // 每帧绘制
  Overlay.onDraw(function (ctx) {
    const pos = player.position();

    // 格子中心 x、脚底 y
    const cx = pos.x + board.cellW / 2 + (cfg.offsetX || 0);
    const feetRatio = cfg.feetRatio == null ? 0.95 : cfg.feetRatio;
    const feetY = pos.y + board.cellH * feetRatio + (cfg.offsetY || 0);

    ctx.save();
    World.apply(ctx);

    // 3.1 有立绘：代码做动作
    if (girl && girl.image) {
      const h = showH;
      const w = h * (girl.width / girl.height);

      // 上下浮动
      const bobMs = cfg.bobMs || 520;
      const bob = Math.sin((animTime / bobMs) * Math.PI * 2) * h * (cfg.bobRatio || 0.06);

      // 左右摇摆（角度转弧度）
      const swayMs = cfg.swayMs || 760;
      const swayDeg = cfg.swayDeg == null ? 4 : cfg.swayDeg;
      const sway = Math.sin((animTime / swayMs) * Math.PI * 2) * (swayDeg * Math.PI) / 180;

      // 挤压拉伸：纵向一伸一缩，横向反向补偿，看起来有弹性
      const squashMs = cfg.squashMs || 380;
      const squashAmt = cfg.squashAmt == null ? 0.05 : cfg.squashAmt;
      const squash = 1 + Math.sin((animTime / squashMs) * Math.PI * 2) * squashAmt;

      // 朝左时水平翻转
      const flip = cfg.flipByDir !== false && player.dir === 'left' ? -1 : 1;

      ctx.translate(cx, feetY - bob);
      ctx.rotate(sway);
      ctx.scale(flip * (1 / squash), squash);
      ctx.drawImage(girl.image, -w / 2, -h, w, h);

      ctx.restore();
      return;
    }

    // 3.2 没立绘：退回精灵图逐帧
    if (!atlas || !atlas.image || !atlas.rects) {
      ctx.restore();
      return;
    }

    const clip = curClip || clipOf(player.dir);

    let rects;
    let framerate = 12;
    try {
      rects = atlas.rects(clip);
      const c = atlas.clip ? atlas.clip(clip) : null;
      if (c && c.framerate) framerate = c.framerate;
    } catch (err) {
      ctx.restore();
      return;
    }
    if (!rects || !rects.length) {
      ctx.restore();
      return;
    }

    const idx = Math.floor((animTime / 1000) * framerate) % rects.length;
    const r = rects[idx];

    const w = showH * (r[2] / r[3]);
    const dx = cx - w / 2;
    const dy = feetY - showH;

    ctx.drawImage(atlas.image, r[0], r[1], r[2], r[3], dx, dy, w, showH);

    ctx.restore();
  }, LAYER);

  console.log('[player] 已创建，路线 ' + player.route.length + ' 格，速度 ' + player.speed + ' 格/秒');

  return { player: player };
}

module.exports = { create: create };
