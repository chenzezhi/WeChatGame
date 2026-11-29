'use strict';

/* ==================== 功能 ====================
 * BattleView —— 战斗的画面（原生画布绘制）
 *
 * 每帧：Ticker 推进 Battle 逻辑 → Overlay 用 Canvas 2D 直接画。
 * 画的东西：篝火、格子上的武器、怪物、子弹、HUD、两个按钮、商店遮罩。
 *
 * 武器形状按种类画（剑 / 斧 / 矛 / 杖），颜色按等级取自武器表，
 * 所以同一把武器 1~4 级一眼能看出差别。
 * ==============================================*/

/* ==================== 用法 ====================
 * const view = BattleView.create({ stage, sm, board, shop, battle, config: COMBAT });
 * view.handleTap(x, y);   // 画布物理像素坐标
 * ==============================================*/

/* ==================== 注意 ====================
 * 逻辑和绘制分开：battle.update(dt) 挂在 Ticker，绘制挂在 Overlay。
 *
 * 人物是 cax 的精灵，永远在覆盖层下面；所以人物所在格子的武器不画，
 * 视觉上就等于「人物压在武器上面」。
 * ==============================================*/

const Overlay = require('./overlay.js');
const Ticker = require('./ticker.js');
const World = require('./world.js');
const Speed = require('./speed.js');
const Sound = require('./sound.js');
const Bgm = require('./bgm.js');
const Fire = require('./fire.js');
const FIRE = require('../config/fire.js');
const Icons = require('./icons.js');
const MonsterSheet = require('./monster-sheet.js');
const Fx = require('./fx.js');
const FxDebug = require('./fx-debug.js');
const Frames = require('./frames.js');
const CardArt = require('./card-art.js');
const MapDecor = require('./map-decor.js');
const UiDraw = require('./ui-draw.js');
const ART = require('../config/art.js');
const assets = require('./asset-manager.js');
const ICONS = require('../config/icons.js');
const MONSTER = require('../config/monster.js');
const texture = require('./texture.js');

// 界面色
// 纯绘图函数都在 shapes.js 里（拆出去是为了控制单文件体积）
const {
  COLOR,
  setIconAtlas,
  setIconProvider,
  roundRectPath,
  drawCoin,
  drawSwordShape,
  drawAxeShape,
  drawSpearShape,
  drawStaffShape,
  drawSpinShape,
  drawHeartShape,
  drawBoltShape,
  drawWeapon,
  drawWeaponAimed,
  drawBadge,
  badgeTextOf,
} = require('./shapes.js');

// 创建战斗视图
// options - { stage, sm, board, shop, battle, config }
// 返回 { handleTap(x, y) }
function create(options) {
  const o = options || {};
  const board = o.board;
  const shop = o.shop;
  const battle = o.battle;
  const cfg = o.config || {};
  const tpl = cfg.template || {};

  if (!board || !battle) {
    console.warn('[battle-view] 缺少 board / battle，战斗画面没有创建');
    return null;
  }

  // 尺寸，单位 px
  const cardSize = board.cellW * 0.6;
  const slotIconSize = (shop && shop.slotSize ? shop.slotSize : board.cellW) * 0.55;
  const bulletSize = board.cellW * (tpl.bulletScale == null ? 0.42 : tpl.bulletScale);
  const monsterSize = board.cellW * (tpl.monsterSizeRatio == null ? 0.5 : tpl.monsterSizeRatio);
  const campfireSize = board.cellW * (tpl.campfireSizeRatio == null ? 1 : tpl.campfireSizeRatio);
  const fontPx = Math.max(12, Math.round(board.cellW * 0.16));

  // 通用图集（垃圾桶、BOSS 横幅、格子底图都在里面）
  const gameMapAtlas = assets.atlas('gameMap');
  const cardAtlas = assets.atlas('武器和格子底座');

  // 把图集交给 shapes，让武器图标从图集里取
  setIconAtlas(cardAtlas);

  // 弓箭单图（竖着的箭）和地图边缘阴影，两张都是独立 png，不是合图
  let arrowTex = null;
  let vignette = null;

  texture.load(ART.arrowImage, function (t) {
    arrowTex = t;
  });

  if (ART.vignette && ART.vignette.file) {
    texture.load(ART.vignette.file, function (t) {
      vignette = t;
    });
  }

  // 弓箭的图标不在武器合图里，用那张单图补位
  // 画出来了返回 true，shapes 就不用手绘尖头形状兜底
  setIconProvider(function (ctx, kind, cx, cy, size) {
    if (kind !== 'sword' || !arrowTex) return false;

    // 图是竖着的，按高度对齐图标尺寸，宽度按原图比例算
    const h = size * 1.25;
    const w = h * (arrowTex.width / Math.max(1, arrowTex.height));

    ctx.drawImage(arrowTex.image, cx - w / 2, cy - h / 2, w, h);
    return true;
  });
  const mapAtlas = assets.atlas(ART.mapAtlas);

  // 地图边缘的树木：按「战斗缩放后的可视范围」铺满，生成一次就好
  // 因为缩放是瞬间完成的，必须提前把屏幕外那片也铺好，否则边缘会空
  const decor = MapDecor.build(board, {
    width: battle.width,
    height: battle.height,
    zoom: tpl.battleZoom || 0.5,
  });

  // 图集一就绪就把树烘焙好（趁加载阶段做完，别等玩家进游戏才卡一下）
  MapDecor.prewarm(mapAtlas, decor);

  // 怪物精灵图：加载一次
  MonsterSheet.load(MONSTER);

  // BOSS 横幅（留空就不画）
  let bossBanner = null;
  if (MONSTER.bossBanner) {
    texture.load(MONSTER.bossBanner,
      function (t) { bossBanner = t; },
      function (err) { console.warn('[battle-view] BOSS 横幅加载失败：' + err.message); });
  }

  // 图标（银币 / 爱心 / 菜单图标）：加载一次
  Icons.load(ICONS);

  // 篝火精灵图：加载一次，之后每帧直接画
  Fire.load(FIRE);

  /* ---------- 左上角第二行：菜单按钮 ---------- */
  const coinSize = Math.round(fontPx * 1.7);
  const coinBoxH = Math.round(coinSize * 1.7);

  const menuBtn = {
    x: 12,
    y: 12 + coinBoxH + 8,
    w: Math.round(coinBoxH * 1.9),
    h: coinBoxH,
  };

  // 设置弹窗：屏幕居中
  const modal = {
    w: battle.width * 0.72,
    h: battle.height * 0.42,
    x: 0,
    y: 0,
  };
  modal.x = (battle.width - modal.w) / 2;
  modal.y = (battle.height - modal.h) / 2;

  const mPad = modal.w * 0.1;
  const rowW = modal.w - mPad * 2;

  // 两条滑条 + 关闭按钮
  const sfxRow = { x: modal.x + mPad, y: modal.y + modal.h * 0.24, w: rowW, h: modal.h * 0.1 };
  const bgmRow = { x: modal.x + mPad, y: modal.y + modal.h * 0.42, w: rowW, h: modal.h * 0.1 };
  const menuRestart = { x: modal.x + mPad, y: modal.y + modal.h * 0.58, w: rowW, h: modal.h * 0.14, label: '重新开始' };
  const closeBtn = { x: modal.x + mPad, y: modal.y + modal.h * 0.76, w: rowW, h: modal.h * 0.14, label: '返回游戏' };

  // 菜单是否打开；正在拖哪条滑条
  let menuOpen = false;
  let sliderActive = null;

  /* ---------- 右上角 UI：波次徽章 + 速度按钮 ---------- */
  const uiSize = Math.round(fontPx * 1.5);
  const uiPadX = uiSize * 0.5;
  const uiPadY = uiSize * 0.35;
  const uiBoxH = uiSize + uiPadY * 2;

  // 速度按钮：贴在波次徽章下面
  const speedBtn = {
    x: battle.width - 12 - uiSize * 2.1,
    y: 12 + uiBoxH + 8,
    w: uiSize * 2.1,
    h: uiBoxH,
  };

  /* ---------- 抽奖按钮：商店外壳左上角 ---------- */
  const gachaBtn = (function () {
    const shell = shop && shop.shell ? shop.shell : null;
    const pad = board.cellW * 0.1;
    const size = board.cellW * 0.36;

    if (!shell) {
      return { x: pad, y: battle.height * 0.66, w: size * 1.5, h: size, label: '抽奖' };
    }

    return {
      x: Math.max(shell.x, 0) + pad,
      y: Math.max(shell.y, 0) + pad,
      w: size * 1.5,
      h: size,
      label: '抽奖',
    };
  })();

  /* ---------- 两个按钮：刷新（带价格）+ 开始战斗，大小一样 ---------- */
  const buttonH = board.cellH * 0.52;
  const buttonW = Math.min(board.cellW * 1.32, battle.width * 0.36);
  const buttonGap = board.cellW * 0.14;

  const slot0 = shop && shop.slots && shop.slots[0] ? shop.slots[0] : null;
  const slotY = slot0 ? slot0.y : battle.height * 0.82;
  const slotH = slot0 ? slot0.h : 0;

  let by = slotY + slotH + board.cellH * 0.12;
  by = Math.min(by, battle.height - buttonH - 8);

  const totalW = buttonW * 2 + buttonGap;
  const leftX = (battle.width - totalW) / 2;

  const refreshButton = {
    x: leftX,
    y: by,
    w: buttonW,
    h: buttonH,
    label: '刷新',
    cost: tpl.refreshCost || 0,
    onTap: function () {
      battle.refreshShop();
    },
  };

  const fightButton = {
    x: leftX + buttonW + buttonGap,
    y: by,
    w: buttonW,
    h: buttonH,
    label: '',            // 只用图标，不写字
    cost: null,
    onTap: function () {
      if (battle.state !== 'build') return;
      battle.startWave();
    },
  };

  // 重新开始按钮：结束时出现在屏幕中间
  const restartButton = {
    x: (battle.width - buttonW) / 2,
    y: (battle.height - buttonH) / 2,
    w: buttonW,
    h: buttonH,
    label: '重新开始',
    cost: null,
    onTap: function () {
      battle.restart();
      lastLine = '重新开始';
    },
  };

  // 上一次操作的结果，HUD 最后一段显示
  let lastLine = '';

  // 屏幕中间弹一下的提示
  let toastText = '';
  let toastUntil = 0;

  // 弹一句话，默认 2 秒后消失
  function showToast(text, ms) {
    toastText = text;
    toastUntil = battle._time + (ms || 2000);
  }

  // 拖拽中：手指位置（屏幕坐标）和要拖的武器定义
  let dragPoint = null;
  let dragDef = null;

  /* ---------- 外壳图片：可能是图片路径，异步读一次 ---------- */
  let shellImg = null;
  if (shop && shop.shell && /[\/.]/.test(String(shop.shell.asset))) {
    texture.load(
      shop.shell.asset,
      function (t) {
        shellImg = t;
        console.log('[battle-view] 外壳图 ' + t.width + 'x' + t.height +
          '，盒子 ' + Math.round(shop.shell.w) + 'x' + Math.round(shop.shell.h) +
          ' @ ' + Math.round(shop.shell.x) + ',' + Math.round(shop.shell.y));
      },
      function (err) { console.warn('[battle-view] 外壳图片加载失败：' + err.message); }
    );
  }

  /* ---------- 垃圾桶：商店外壳右上角 ---------- */
  const trashSize = board.cellW * 0.4;
  const trashRect = (function () {
    const shell = shop && shop.shell ? shop.shell : null;
    const pad = board.cellW * 0.12;

    if (!shell) {
      return { x: battle.width - trashSize - pad, y: battle.height * 0.7, w: trashSize, h: trashSize };
    }

    // 外壳可能超出屏幕，取个不越界的位置
    const right = Math.min(shell.x + shell.w, battle.width) - pad;
    const top = Math.max(shell.y, 0) + pad;

    return { x: right - trashSize, y: top, w: trashSize, h: trashSize };
  })();

  // 按下时命中的格子 / 槽位（还没确认是不是拖拽）
  let pendingCell = null;
  let pendingSlot = null;

  // 真正开始拖之后，源格子 / 槽位要先「空出来」
  let dragFromCell = null;
  let dragFromSlot = null;

  // 当前世界缩放，逐帧向目标靠拢
  let worldZoom = 1;

  // 把一组 cax 对象按世界缩放摆好（围绕篝火中心）
  // sprites - 带 _baseX / _baseY / _baseScale 的对象数组
  // z - 缩放倍数
  function scaleSprites(sprites, z) {
    if (!sprites) return;
    const c = battle.campfire;

    for (let i = 0; i < sprites.length; i++) {
      const n = sprites[i];
      n.x = c.x + (n._baseX - c.x) * z;
      n.y = c.y + (n._baseY - c.y) * z;
      n.scale = (n._baseScale || 1) * z;
    }
  }

  // 统一显隐
  // sprites - cax 对象数组
  // v - true 显示 / false 隐藏
  function setVisible(sprites, v) {
    if (!sprites) return;
    for (let i = 0; i < sprites.length; i++) sprites[i].visible = v;
  }

  /* ---------- 绘制 ---------- */
  // 把这一帧所有动态内容画出来
  // ctx - Canvas 2D 上下文，坐标是画布物理像素
  function paintAll(ctx) {
    // 调试选择器：铺满屏幕，其它一律不画
    if (ART.iconPicker) {
      drawIconPicker(ctx);
      return;
    }

    // 调试：特效切图视图（大图 + 切图方框）
    if (ART.fxDebug) {
      FxDebug.draw(ctx, battle.width, battle.height);
      return;
    }

    // 特效计时：按真实时间推进，播完的自动出队
    Fx.update();

    // 0. 世界缩放：布阵 1，战斗时缩小（平滑过渡）
    const targetZoom = battle.state === 'build' ? 1 : (tpl.battleZoom || 0.62);
    worldZoom += (targetZoom - worldZoom) * 0.18;
    if (Math.abs(targetZoom - worldZoom) < 0.002) worldZoom = targetZoom;

    World.set(worldZoom, battle.campfire.x, battle.campfire.y);
    battle.viewZoom = worldZoom;   // 子弹回收按这个算屏幕边界

    // 棋盘与商店是 cax 对象，只能手改坐标和 scale 来跟着缩
    scaleSprites(board.sprites, worldZoom);
    scaleSprites(shop && shop.sprites, worldZoom);

    // 战斗时把商店整块藏起来（外壳 + 槽位），打完再露出来
    setVisible(shop && shop.sprites, battle.state === 'build');

    // 下面画的东西都在世界坐标里，统一套缩放
    ctx.save();
    World.apply(ctx);

    // 0. 地图边缘的树（最底层装饰）
    MapDecor.draw(ctx, mapAtlas, decor);

    // 1. 篝火：先画底座，再画火
    const fbW = campfireSize * (ART.fireBaseWidthRatio || 1.15);
    Frames.drawByWidth(ctx, mapAtlas, ART.fireBase,
      battle.campfire.x,
      battle.campfire.y + campfireSize * (ART.fireBaseOffsetY || 0.34),
      fbW);

    Fire.draw(ctx, battle.campfire.x, battle.campfire.y, campfireSize, battle._time);

    // 2. 格子上的卡牌：不旋转，永远朝上摆着
    // 正在被拖走的那一格先空出来，做出「拔出来」的效果
    for (let i = 0; i < board.cells.length; i++) {
      const cell = board.cells[i];
      if (!cell.card || !cell.card.def) continue;
      if (cell === dragFromCell) continue;

      // 格子底座（按等级变色）+ 武器图标
      // 底座和格子同尺寸，放上去正好盖满，不会露出格子边
      CardArt.drawCell(ctx, cardAtlas, cell.card.level, cell.x + cell.w / 2, cell.y + cell.h / 2, cell.w);
      drawWeapon(ctx, cell.card.def, cell.x + cell.w / 2, cell.y + cell.h / 2, cardSize);
      drawBadge(ctx, badgeTextOf(cell.card.def), cell.x + cell.w * 0.86, cell.y + cell.h * 0.9, board.cellW * 0.13);
    }

    // 2.5 篝火血量：画在卡片之后，才不会被格子上的卡盖住
    // 掉血时爱心会「蹦两下」：先放大再回弹，幅度不大但有反馈
    const st = battle.status();
    const heartBase = campfireSize * 0.26;

    let heartScale = 1;
    if (battle.hpPulseT > 0) {
      const t = 1 - battle.hpPulseT / 260;              // 0 → 1
      heartScale = 1 + Math.sin(t * Math.PI * 3) * (1 - t) * 0.45;
    }

    const heartSize = heartBase * heartScale;
    const hx = battle.campfire.x + campfireSize * 0.3;
    const hy = battle.campfire.y + campfireSize * 0.34;

    drawHeartShape(ctx, '#ff4d6d', hx, hy, heartSize);
    drawBadge(ctx, String(Math.round(st.hp)), hx + heartBase * 1.5, hy + heartBase * 0.55, campfireSize * 0.2);

    // 5. 怪物：精英 / 首领用精灵图，普通小怪还是代码画的形状
    let bossAlive = false;

    for (let i = 0; i < battle.monsters.length; i++) {
      const m = battle.monsters[i];
      const kind = m.rec.kind;

      if (kind === 'boss') bossAlive = true;

      const act = MONSTER.actions[kind];
      const sizeRatio = MONSTER.size[kind];

      // 击退偏移只影响画面，不影响真实坐标（怪物还在走）
      const mx = m.x + (m.kx || 0);
      const my = m.y + (m.ky || 0);

      if (act && sizeRatio) {
        const hh = board.cellW * sizeRatio;
        const action = m.attacking ? act.atk : act.walk;
        MonsterSheet.draw(ctx, action, m.animT, mx, my, hh);

        // 白闪：命中瞬间在怪身上叠一层很淡的白，70ms 内快速衰减
        if (m.flashT > 0) {
          const a = (m.flashT / 70) * 0.35;
          ctx.globalAlpha = a;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(mx, my, hh * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // 血条：精灵图没有内置血条，这里补一条
      if (act && MonsterSheet.ready() && m.maxHp > 1) {
        const bw = board.cellW * (sizeRatio || 0.6) * 0.7;
        const bh = Math.max(3, board.cellW * 0.02);
        const bx = m.x - bw / 2;
        const by = m.y - board.cellW * (sizeRatio || 0.6) * 0.5 - bh * 2;
        ctx.fillStyle = COLOR.hpBack;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = COLOR.hpFill;
        ctx.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), bh);
      }
    }

    // 6. 子弹：旋刃自转放大，普通子弹朝目标
    for (let i = 0; i < battle.bullets.length; i++) {
      const b = battle.bullets[i];

      if (b.spin) {
        const size = bulletSize * (b.growScale || 1) * 2;
        drawWeaponAimed(ctx, b.def, b.x, b.y, size, b.spinAngle || 0);
        continue;
      }

      const angle = b.target && b.target.alive
        ? Math.atan2(b.target.y + (b.oy || 0) - b.y, b.target.x + (b.ox || 0) - b.x)
        : Math.atan2(b.vy || 0, b.vx || 1);

      // 弓箭：直接拉那张单图，转成飞行方向
      if (b.def.kind === 'sword' && arrowTex) {
        const len = bulletSize * 2.4;                                 // 箭长
        const th = len * (arrowTex.width / Math.max(1, arrowTex.height)); // 箭粗，按原图比例

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(angle + Math.PI / 2);   // 图本身朝上，转 90° 才朝右
        ctx.drawImage(arrowTex.image, -th / 2, -len / 2, th, len);
        ctx.restore();
        continue;
      }

      drawWeaponAimed(ctx, b.def, b.x, b.y, bulletSize, angle);
    }

    // 12. 商店最后画：外壳 → 槽位 → 卡牌 → 垃圾桶（保证在最上层）
    // 商店：外壳 → 槽位底图 → 卡牌图标 → 价格 → 垃圾桶
    if (shop && shop.shell) {
      const build = battle.state === 'build';

      // 4.1 外壳（图片路径也能画）+ 顶部标题
      if (build) {
        drawShell(ctx);
        drawShopTitle(ctx);
      }

      // 4.2 槽位
      if (shop.slots) {
        for (let i = 0; i < shop.slots.length; i++) {
          const slot = shop.slots[i];

          if (!build) continue;

          const phase = battle.gacha.phase;

          // 选宝箱：三个槽位显示宝箱 + 价格
          if (phase === 'chests') {
            const chests = tpl.chests || [];
            const chest = chests[i] || chests[0];
            if (chest) UiDraw.drawChest(ctx, slot, i, chest.price || 0, battle.coins);
            continue;
          }

          // 滚动中：显示随机预览卡，带一点上移
          if (phase === 'rolling') {
            const pv = battle.gacha.preview[i];
            if (pv) {
              const drift = ((battle.gacha.t % 120) / 120) * slot.h * 0.12;

              // 底座跟着等级变色，滚动时看起来就是一张张卡在过
              CardArt.drawSlot(ctx, cardAtlas, pv.level, slot.x, slot.y, slot.w, slot.h);
              drawWeapon(ctx, pv, slot.x + slot.w / 2, slot.y + slot.h * 0.4 + drift, slotIconSize);
            }
            continue;
          }

          if (slot.sold || !slot.weapon) continue;
          if (slot === dragFromSlot) continue;   // 正在被拖走

          // 整张卡 = 等级底色 + 武器图标（和棋盘上同一套，拖走时整块消失）
          CardArt.drawSlot(ctx, cardAtlas, slot.level, slot.x, slot.y, slot.w, slot.h);
          drawWeapon(ctx, slot.weapon, slot.x + slot.w / 2, slot.y + slot.h * 0.42, slotIconSize);
          drawBadge(ctx, badgeTextOf(slot.weapon), slot.x + slot.w * 0.84, slot.y + slot.h * 0.58, slot.w * 0.14);

          // 抽奖结果：价格位写「免费」
          if (phase === 'result') UiDraw.drawFreeLabel(ctx, slot);
          else UiDraw.drawSlotPrice(ctx, slot, battle.coins);
        }
      }

      // 4.3 抽奖 / 返回 按钮 + 垃圾桶
      if (build) {
        const ph = battle.gacha.phase;

        // 抽奖阶段：蓝色按钮写字；宝箱/结果阶段：不要底色，直接画放大的返回图标
        if (ph === 'off') {
          gachaBtn.label = '抽奖';
          UiDraw.drawButton(ctx, gachaBtn, COLOR.refreshBtn, null, true);
        } else if (ph === 'chests' || ph === 'result') {
          const iconSize = gachaBtn.h * 1.5;
          const iconOk = Icons.draw(ctx, 'back',
            gachaBtn.x + gachaBtn.w / 2, gachaBtn.y + gachaBtn.h / 2, iconSize);

          if (!iconOk) {
            gachaBtn.label = '返回';
            UiDraw.drawButton(ctx, gachaBtn, COLOR.fightBtn, null, true);
          }
        }

        // 垃圾桶只在正常阶段和出结果阶段有用
        if (ph === 'off' || ph === 'result') drawTrash(ctx, isOverTrash());
      }
    }


    // 世界内容画完，恢复屏幕坐标，按钮和 HUD 不跟着缩
    Fx.draw(ctx);
    ctx.restore();

    // 地图边缘阴影：铺满整个画布，把四周压暗（画在 HUD 之前，不遮按钮）
    if (vignette && ART.vignette) {
      ctx.save();
      ctx.globalAlpha = ART.vignette.alpha == null ? 0.75 : ART.vignette.alpha;
      if (ART.vignette.blend) ctx.globalCompositeOperation = ART.vignette.blend;
      ctx.drawImage(vignette.image, 0, 0, battle.width, battle.height);
      ctx.restore();
    }

    // 7.5 BOSS 来袭横幅（屏幕坐标，不受世界缩放影响）
    // 出现时抖动一下，停留，最后淡出
    if (battle.bossBannerAt >= 0) {
      const elapsed = battle._time - battle.bossBannerAt;
      const total = MONSTER.bossBannerMs || 3000;

      if (elapsed < total) {
        const bw = battle.width * (MONSTER.bossBannerWidthRatio || 1.2);
        const by = battle.height * (MONSTER.bossBannerTopRatio || 0.12);

        // 最后 0.4 秒淡出
        const fadeStart = total - 400;
        const alpha = elapsed > fadeStart ? Math.max(0, (total - elapsed) / 400) : 1;

        // 前 1.5 秒左右摇摆，幅度越来越小
        let shake = 0;
        const shakeMs = MONSTER.bossBannerShakeMs || 1500;
        if (elapsed < shakeMs) {
          const k = 1 - elapsed / shakeMs;
          shake = Math.sin(elapsed / 55) * 0.05 * k;
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(battle.width / 2, by);

        if (shake) {
          ctx.rotate(shake);
          ctx.translate(Math.sin(elapsed / 40) * 6 * (1 - elapsed / shakeMs), 0);
        }

        // 优先用图集帧（gameMap 里的「BOSS 来袭」）
        let drawn = false;
        if (MONSTER.bossBannerFrame) {
          drawn = Frames.drawByWidth(ctx, gameMapAtlas, MONSTER.bossBannerFrame, 0, 0, bw);
        }

        // 没图集帧就用单独图片
        if (!drawn && bossBanner && bossBanner.image) {
          const bh = bw * (bossBanner.height / bossBanner.width);
          ctx.drawImage(bossBanner.image, -bw / 2, -bh / 2, bw, bh);
        }

        ctx.restore();
      }
    }

    // 8. 两个按钮（刷新价格每次会涨，实时读）
    if (battle.state === 'build') {
      const rp = battle.refreshPrice();
      UiDraw.drawButton(ctx, refreshButton, COLOR.refreshBtn, rp, battle.coins >= rp);
      UiDraw.drawButton(ctx, fightButton, COLOR.fightBtn, null, true, 'combat');
    } else if (battle.state === 'over') {
      // 全屏压暗，中间出一个重新开始
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, battle.width, battle.height);
      UiDraw.drawButton(ctx, restartButton, COLOR.fightBtn, null, true);
    }

    // 9. 拖拽：平时原样跟手；到垃圾桶上方时缩小并上抬，别挡住红光
    if (dragPoint && dragDef) {
      const lv = dragDef.level || 1;
      const s0 = shop && shop.slots && shop.slots[0] ? shop.slots[0] : null;

      // 直接用卡槽的尺寸，保证和槽里看到的一模一样
      let gw = s0 ? s0.w : slotIconSize * 1.2;
      let gh = s0 ? s0.h : slotIconSize * 1.6;
      let cx2 = dragPoint.x;
      let cy2 = dragPoint.y;
      let iconSize = slotIconSize;

      // 悬停在垃圾桶上：缩小 + 上抬，让垃圾桶（红光）露出来
      if (isOverTrash() && dragFromCell && dragFromCell.card) {
        const k = ART.trashShrink == null ? 0.55 : ART.trashShrink;
        gw *= k;
        gh *= k;
        iconSize *= k;
        cy2 -= gh * (ART.trashLiftRatio == null ? 0.75 : ART.trashLiftRatio);
      }

      CardArt.drawSlot(ctx, cardAtlas, lv, cx2 - gw / 2, cy2 - gh / 2, gw, gh);
      drawWeapon(ctx, dragDef, cx2, cy2, iconSize);

      drawDragHint(ctx, dragDef);
    }

    // 9.5 抽奖的两种提示
    if (battle.gacha.phase === 'jackpot') {
      // 三个槽位压暗，中间写奖励多少银币
      if (shop && shop.slots && shop.slots.length) {
        const a = shop.slots[0];
        const b2 = shop.slots[shop.slots.length - 1];
        ctx.fillStyle = 'rgba(10,12,18,0.62)';
        roundRectPath(ctx, a.x, a.y, (b2.x + b2.w) - a.x, a.h, a.w * 0.1);
        ctx.fill();
      }

      const size = Math.round(fontPx * 2.2);
      ctx.font = 'bold ' + size + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const text = '豹子！+' + battle.gacha.reward + ' 银币';
      const jx = battle.width / 2;
      const jy = shop && shop.slots && shop.slots[0] ? shop.slots[0].y + shop.slots[0].h / 2 : battle.height * 0.85;

      ctx.lineWidth = Math.max(3, size * 0.14);
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText(text, jx, jy);

      ctx.fillStyle = '#ffd94a';
      ctx.fillText(text, jx, jy);
    }

    // 弹一下的提示：2 秒后自动消失，最后 0.3 秒淡出
    if (toastUntil > battle._time && toastText) {
      const left = toastUntil - battle._time;
      const alpha = Math.min(1, left / 300);

      const size = Math.round(fontPx * 1.7);
      ctx.font = 'bold ' + size + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const tx = battle.width / 2;
      const ty = battle.height * 0.58;

      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(3, size * 0.16);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(toastText, tx, ty);

      ctx.fillStyle = '#ffe9c9';
      ctx.fillText(toastText, tx, ty);
      ctx.globalAlpha = 1;
    }

    // 10. HUD：左上角银币
    drawHud(ctx);

    // 11. 右上角：第几波 + 速度按钮
    drawWave(ctx);
    drawSpeedBtn(ctx);

    // 12. 左上角菜单按钮
    drawMenuBtn(ctx);

    // 13. 设置弹窗在单独的层画（见下面的 Overlay.onDraw），这里不画

  }

  function drawDragHint(ctx, def) {
    // 顶部留白：不贴边，也不和左上角的银币打架
    const y = fontPx * 10;
    const size = Math.round(fontPx * 1.2);

    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let text;

    // 拖到垃圾桶上：显示能卖多少
    if (isOverTrash() && dragFromCell && dragFromCell.card) {
      text = '卖出 +' + battle.sellPrice(dragFromCell.card.def) + ' 银币';
    } else if (def.type === 'heal' || def.kind === 'heal') {
      text = '耐久 +' + (def.heal || 0);
    } else if (def.type === 'speed' || def.kind === 'speed') {
      const sec = ((def.durationMs || 0) / 1000).toFixed(1).replace(/\.0$/, '');
      text = '移动速度 ×' + (def.speedMul || 0) + '    持续 ' + sec + ' 秒';
    } else {
      // 攻速换成「每秒几次」，比毫秒直观
      const perSec = def.cdMs ? (1000 / def.cdMs).toFixed(2).replace(/0$/, '') : '0';
      text = '伤害 ' + (def.damage || 0) +
        '    攻击速度 ' + perSec + ' 次/秒' +
        '    数量 ×' + (def.shots || 1);
    }

    // 文字颜色压暗，外面描一圈浅边保证背景变化也看得清
    ctx.lineWidth = Math.max(3, size * 0.16);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.strokeText(text, battle.width / 2, y);

    ctx.fillStyle = 'rgba(46,56,74,0.95)';
    ctx.fillText(text, battle.width / 2, y);
  }

  // 手指（拖拽中）是否在垃圾桶上
  function isOverTrash() {
    if (!dragPoint || !dragDef) return false;
    const p = World.toWorld(dragPoint.x, dragPoint.y);
    return inside(p.x, p.y, trashRect);
  }

  function drawShopTitle(ctx) {
    const s = shop && shop.shell ? shop.shell : null;
    const sc = (shop && shop.cfg) || {};      // 标题配置在商店里，不在战斗配置里
    if (!s || !sc.title) return;

    const size = Math.max(12, Math.round(s.h * (sc.titleFontRatio == null ? 0.16 : sc.titleFontRatio)));
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h * (sc.titleTopRatio == null ? 0.05 : sc.titleTopRatio);

    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 深色描边，保证花纹背景上也看得清
    ctx.lineWidth = Math.max(2, size * 0.16);
    ctx.strokeStyle = 'rgba(30,20,10,0.65)';
    ctx.strokeText(sc.title, cx, cy);

    ctx.fillStyle = sc.titleColor || '#ffe9c9';
    ctx.fillText(sc.title, cx, cy);
  }

  function drawShell(ctx) {
    const s = shop && shop.shell ? shop.shell : null;
    if (!s) return;

    // 1. 不透明底板
    ctx.fillStyle = '#1b2230';
    roundRectPath(ctx, s.x, s.y, s.w, s.h, Math.min(s.w, s.h) * 0.04);
    ctx.fill();

    if (!shellImg || !shellImg.image) return;

    // 2. 图片铺进盒子：缩放方式和对齐方式都由配置决定
    //    cover  按「铺满」缩放（比例不符时四边裁）
    //    width  按宽度缩放（高度可能溢出，上下按 anchor 裁）
    //    height 按高度缩放（宽度可能溢出，左右裁）
    const fit = tpl.shellFit || 'width';
    const anchor = tpl.shellAnchor || 'top';

    let scale;
    if (fit === 'height') scale = s.h / shellImg.height;
    else if (fit === 'cover') scale = Math.max(s.w / shellImg.width, s.h / shellImg.height);
    else scale = s.w / shellImg.width;

    const w = shellImg.width * scale;
    const h = shellImg.height * scale;

    // 水平：默认居中（宽度不会裁时无所谓）
    const dx = s.x + (s.w - w) / 2;

    // 垂直：top 保住顶部装饰边，bottom 贴底，center 居中裁
    let dy;
    if (anchor === 'bottom') dy = s.y + s.h - h;
    else if (anchor === 'center') dy = s.y + (s.h - h) / 2;
    else dy = s.y;

    ctx.save();
    roundRectPath(ctx, s.x, s.y, s.w, s.h, Math.min(s.w, s.h) * 0.04);
    ctx.clip();
    ctx.drawImage(shellImg.image, dx, dy, w, h);
    ctx.restore();
  }

  // 画垃圾桶：优先用图集里的 recycle（悬停换 recycle2），没有才代码画
  function drawTrash(ctx, hover) {
    const r = trashRect;

    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;

    // 悬停时先在底部铺一层「红光」（recycle2 本身就是淡红底色图）
    if (hover) {
      Frames.draw(ctx, gameMapAtlas, 'recycle2', cx, cy, r.h * 1.5);
    }

    // 上面永远画垃圾桶本体
    if (Frames.draw(ctx, gameMapAtlas, 'recycle', cx, cy, r.h * 1.15)) return;

    // 兜底：代码画垃圾桶（cx / cy 上面已经算过了）

    // 底板
    ctx.fillStyle = hover ? 'rgba(220,70,70,0.3)' : 'rgba(0,0,0,0.35)';
    roundRectPath(ctx, r.x, r.y, r.w, r.h, r.w * 0.18);
    ctx.fill();

    const bodyW = r.w * 0.42;
    const bodyH = r.h * 0.4;
    const bx = cx - bodyW / 2;
    const by = cy - bodyH * 0.3;
    const color = hover ? '#ff9a9a' : '#d6dde8';

    // 桶身
    ctx.fillStyle = color;
    roundRectPath(ctx, bx, by, bodyW, bodyH, bodyW * 0.16);
    ctx.fill();

    // 桶身竖纹
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = Math.max(1, r.w * 0.03);
    for (let i = -1; i <= 1; i++) {
      const x = cx + i * bodyW * 0.26;
      ctx.beginPath();
      ctx.moveTo(x, by + bodyH * 0.22);
      ctx.lineTo(x, by + bodyH * 0.78);
      ctx.stroke();
    }

    // 盖子：hover 时掀起一个角度
    const lidW = bodyW * 1.24;
    const lidH = r.h * 0.09;
    ctx.fillStyle = color;

    if (hover) {
      ctx.save();
      ctx.translate(cx - lidW / 2, by - r.h * 0.12);
      ctx.rotate(-0.5);
      roundRectPath(ctx, 0, 0, lidW, lidH, lidH * 0.5);
      ctx.fill();
      ctx.restore();
    } else {
      roundRectPath(ctx, cx - lidW / 2, by - r.h * 0.12, lidW, lidH, lidH * 0.5);
      ctx.fill();
    }
  }

  function drawSpeedBtn(ctx) {
    const b = speedBtn;
    ctx.fillStyle = COLOR.hudBg;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, b.h * 0.3);
    ctx.fill();

    const text = Speed.label();
    ctx.font = 'bold ' + Math.round(uiSize * 0.9) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = Speed.get() > 1 ? '#ffd94a' : COLOR.hud;
    ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2);
  }

  // ============ 调试：武器图标选择器 ============
  // 把所有 prop_icon_* 按图上的位置铺满屏幕，编号从 1 开始（001、002…）
  function drawIconPicker(ctx) {
    const W = battle.width;
    const H = battle.height;

    ctx.fillStyle = '#0e1218';
    ctx.fillRect(0, 0, W, H);

    // 收集所有图标帧，带上它在大图里的位置
    const items = [];
    const names = (cardAtlas.names || []);
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      if (!/^prop_icon_/.test(name)) continue;

      let f = null;
      try { f = cardAtlas.get(name); } catch (e) { f = null; }
      if (!f) continue;

      items.push({ name: name, x: f.x, y: f.y });
    }

    if (!items.length) {
      ctx.fillStyle = '#ff8080';
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('图集里没找到 prop_icon_*', W / 2, H / 2);
      return;
    }

    // 按图上的位置排序：从上到下、从左到右
    items.sort(function (a, b) {
      return (a.y - b.y) || (a.x - b.x);
    });

    // 网格：8 列，行数自适应，保证全部塞进屏幕
    const cols = 8;
    const rows = Math.ceil(items.length / cols);
    const cw = W / cols;
    const ch = H / rows;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const cx = (i % cols) * cw;
      const cy = Math.floor(i / cols) * ch;

      // 格子边框
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 1, cy + 1, cw - 2, ch - 2);

      // 图标（占格子 55% 高）
      Frames.draw(ctx, cardAtlas, it.name, cx + cw / 2, cy + ch * 0.38, ch * 0.52);

      // 编号：从 1 开始，补零到三位
      const n = i + 1;
      const label = n < 10 ? '00' + n : n < 100 ? '0' + n : String(n);

      ctx.fillStyle = '#ffe9c9';
      ctx.font = 'bold ' + Math.round(ch * 0.17) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx + cw / 2, cy + ch * 0.82);
    }
  }

  // 左上角：菜单按钮（齿轮图标，不要底色）
  function drawMenuBtn(ctx) {
    const b = menuBtn;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;

    // 图标比按钮本身大一点，看起来更醒目
    if (Icons.draw(ctx, 'gear', cx, cy, b.h * 1.35)) return;

    // 没有图标才退回三条横线
    ctx.fillStyle = COLOR.hudBg;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, b.h * 0.3);
    ctx.fill();

    const half = b.w * 0.22;
    const lineH = Math.max(2, b.h * 0.08);

    ctx.fillStyle = COLOR.hud;
    for (let i = -1; i <= 1; i++) {
      roundRectPath(ctx, cx - half, cy + i * b.h * 0.18 - lineH / 2, half * 2, lineH, lineH * 0.5);
      ctx.fill();
    }
  }

  // 画一条音量滑条
  // row - 行的位置
  // label - 文字
  // value - 0~1
  function drawSlider(ctx, row, label, value, iconKey) {
    const size = Math.round(fontPx * 1.2);

    // 图标（有就用图，没有就只写文字）
    let labelX = row.x;
    if (iconKey && Icons.draw(ctx, iconKey, row.x + size * 0.6, row.y - size * 0.9, size * 1.1)) {
      labelX = row.x + size * 1.4;
    }

    // 文字 + 百分比
    ctx.font = size + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e6ecf5';
    ctx.fillText(label, labelX, row.y - size * 0.9);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#a8bcd4';
    ctx.fillText(Math.round(value * 100) + '%', row.x + row.w, row.y - size * 0.9);

    // 轨道
    const trackH = Math.max(6, row.h * 0.32);
    const ty = row.y + row.h * 0.4;

    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRectPath(ctx, row.x, ty - trackH / 2, row.w, trackH, trackH / 2);
    ctx.fill();

    // 已填充部分
    ctx.fillStyle = '#6fb0ff';
    roundRectPath(ctx, row.x, ty - trackH / 2, Math.max(trackH, row.w * value), trackH, trackH / 2);
    ctx.fill();

    // 滑块
    const knobR = trackH * 0.9;
    const kx = row.x + row.w * value;
    ctx.beginPath();
    ctx.arc(kx, ty, knobR, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // 画设置弹窗（盖在一切上面）
  function drawMenu(ctx) {
    // 全屏压暗
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, battle.width, battle.height);

    // 面板背景：有美术图就铺图，没有才画深色底
    const bg = Icons.image ? Icons.image('menuBg') : null;

    if (bg) {
      // cover 铺满弹窗（比例不符就裁掉多出来的部分）
      const s = Math.max(modal.w / bg.width, modal.h / bg.height);
      const bw = bg.width * s;
      const bh = bg.height * s;

      ctx.save();
      roundRectPath(ctx, modal.x, modal.y, modal.w, modal.h, modal.w * 0.04);
      ctx.clip();
      ctx.drawImage(bg.image, modal.x + (modal.w - bw) / 2, modal.y + (modal.h - bh) / 2, bw, bh);
      ctx.restore();
    } else {
      ctx.fillStyle = '#1b2433';
      roundRectPath(ctx, modal.x, modal.y, modal.w, modal.h, modal.w * 0.04);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 标题
    const titleSize = Math.round(fontPx * 1.6);
    ctx.font = 'bold ' + titleSize + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText('设置', modal.x + modal.w / 2, modal.y + modal.h * 0.12);

    // 两条滑条
    drawSlider(ctx, sfxRow, '游戏音效', Sound.getMaster(), 'sfx');
    drawSlider(ctx, bgmRow, '游戏音乐', Bgm.getVolume(), 'music');

    // 重新开始
    roundRectPath(ctx, menuRestart.x, menuRestart.y, menuRestart.w, menuRestart.h, menuRestart.h * 0.25);
    ctx.fillStyle = '#7a3b3b';
    ctx.fill();
    ctx.fillStyle = COLOR.btnText;
    ctx.font = 'bold ' + Math.round(menuRestart.h * 0.45) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(menuRestart.label, menuRestart.x + menuRestart.w / 2, menuRestart.y + menuRestart.h / 2);

    // 返回游戏
    roundRectPath(ctx, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h, closeBtn.h * 0.25);
    ctx.fillStyle = COLOR.fightBtn;
    ctx.fill();

    ctx.fillStyle = COLOR.btnText;
    ctx.font = 'bold ' + Math.round(closeBtn.h * 0.45) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(closeBtn.label, closeBtn.x + closeBtn.w / 2, closeBtn.y + closeBtn.h / 2);
  }

  // 右上角：第几波
  function drawWave(ctx) {
    const wave = battle.wave;
    const text = wave > 0 ? '第 ' + wave + ' 波' : '待战';
    const size = Math.round(fontPx * 1.5);

    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const padX = size * 0.5;
    const padY = size * 0.35;
    const tw = ctx.measureText(text).width;
    const boxW = tw + padX * 2;
    const boxH = size + padY * 2;

    const x = battle.width - 12 - boxW;
    const y = 12;

    ctx.fillStyle = COLOR.hudBg;
    roundRectPath(ctx, x, y, boxW, boxH, boxH * 0.3);
    ctx.fill();

    ctx.fillStyle = COLOR.hud;
    ctx.fillText(text, x + boxW - padX, y + boxH / 2);
  }

  // 画 HUD：只剩银币图标 + 数量，左上角，字号放大
  function drawHud(ctxRef) {
    const coins = battle.coins;
    const size = Math.round(fontPx * 1.7);
    const iconR = size * 0.5;
    const numText = String(coins);

    ctxRef.font = 'bold ' + size + 'px sans-serif';
    ctxRef.textAlign = 'left';
    ctxRef.textBaseline = 'middle';

    const padX = size * 0.5;
    const padY = size * 0.35;
    const numW = ctxRef.measureText(numText).width;
    const gap = size * 0.3;
    const boxW = padX * 2 + iconR * 2 + gap + numW;
    const boxH = size + padY * 2;

    // 半透明底板，保证任何背景上都看得清
    ctxRef.fillStyle = COLOR.hudBg;
    roundRectPath(ctxRef, 12, 12, boxW, boxH, boxH * 0.3);
    ctxRef.fill();

    // 银币图标
    const iconCx = 12 + padX + iconR;
    const iconCy = 12 + boxH / 2;
    drawCoin(ctxRef, iconCx, iconCy, iconR);

    // 数量
    ctxRef.fillStyle = COLOR.hud;
    ctxRef.fillText(numText, iconCx + iconR + gap, iconCy);
  }

  // HUD 的文字在 drawHud 里画，不需要额外的上下文变量

  /* ---------- 点击 ---------- */
  // 点是否落在矩形里
  function inside(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  // 屏幕坐标是否落在某个格子上
  // x, y - 世界坐标
  // 返回 Cell 或 null
  function cellAtPoint(x, y) {
    for (let i = 0; i < board.cells.length; i++) {
      const cell = board.cells[i];
      if (inside(x, y, cell)) return cell;
    }
    return null;
  }

  // 世界坐标是否落在某个商店槽位上
  // x, y - 世界坐标
  // 返回 Slot 或 null
  function slotAtPoint(x, y) {
    if (!shop || !shop.slots) return null;
    for (let i = 0; i < shop.slots.length; i++) {
      if (inside(x, y, shop.slots[i])) return shop.slots[i];
    }
    return null;
  }

  // 按下时只记录「按住的是什么」，不执行任何动作
  // 拖动要靠这些信息（dragDef 决定跟手的图标，pending* 决定从哪拖出来的）
  function handlePress(x, y) {
    pendingCell = null;
    pendingSlot = null;
    dragDef = null;

    // 菜单打开时：只处理滑条
    if (menuOpen) {
      if (inside(x, y, sfxRow)) { sliderActive = 'sfx'; applySlider('sfx', x); }
      else if (inside(x, y, bgmRow)) { sliderActive = 'bgm'; applySlider('bgm', x); }
      return;
    }

    // 宝箱阶段和滚动中不能拖
    if (battle.gacha.phase === 'chests' || battle.gacha.phase === 'rolling') return;

    const pt = World.toWorld(x, y);

    const slot = slotAtPoint(pt.x, pt.y);
    if (slot && !slot.sold && slot.weapon) {
      pendingSlot = slot;
      dragDef = slot.weapon;
      return;
    }

    const cell = cellAtPoint(pt.x, pt.y);
    if (cell && cell.card) {
      pendingCell = cell;
      dragDef = cell.card.def;
    }
  }

  // 拖拽中：记下手指位置；第一次移动时把源格子/槽位「拔出来」
  function handleDrag(x, y) {
    if (battle.state !== 'build' || !dragDef) return;

    // 还没标记源：现在确认是在拖，把源空出来
    if (!dragFromCell && !dragFromSlot) {
      dragFromCell = pendingCell;
      dragFromSlot = pendingSlot;
    }

    dragPoint = { x: x, y: y };
  }

  // 拖拽落地：从商店拖是买，从棋盘拖是移动 / 合成
  // sx, sy - 按下的位置；ex, ey - 抬手的位置；moved - 是否真的拖动了
  // 返回 true 表示成功了
  function handleDrop(sx, sy, ex, ey, moved) {
    if (sliderActive) { sliderActive = null; return false; }
    // 先取回源，再清状态
    const fromCell = dragFromCell;
    const fromSlot = dragFromSlot;

    dragPoint = null;
    dragDef = null;
    pendingCell = null;
    pendingSlot = null;
    dragFromCell = null;
    dragFromSlot = null;

    if (!moved || battle.state !== 'build') return false;
    if (battle.gacha.phase === 'chests' || battle.gacha.phase === 'rolling') return false;

    const to = World.toWorld(ex, ey);
    const toCell = cellAtPoint(to.x, to.y);

    // 0. 丢到垃圾桶上：卖掉（只对棋盘上的卡有效）
    if (fromCell && fromCell.card && inside(to.x, to.y, trashRect)) {
      const gain = battle.sellCard(fromCell);
      lastLine = '卖出 +' + gain;
      return gain > 0;
    }

    // 1. 从商店槽位拖出来：买
    if (fromSlot && !fromSlot.sold && fromSlot.weapon) {
      battle.selectSlot(fromSlot);
      if (!toCell) {
        lastLine = '没放到格子上';
        return false;
      }
      const ok = battle.placeWeapon(toCell, battle.selected);
      lastLine = ok ? '买到第 ' + toCell.index + ' 格' : '放不了（不同类/满级/没钱）';
      return ok;
    }

    // 2. 从棋盘格子拖出来：移动 或 合成
    if (fromCell && fromCell.card) {
      if (!toCell) {
        lastLine = '没放到格子上';
        return false;
      }
      const ok = battle.moveWeapon(fromCell, toCell);
      lastLine = ok ? (toCell.card.level > 1 ? '合到 ' + toCell.card.level + ' 级' : '挪过去了') : '挪不了（不同类/满级）';
      return ok;
    }

    lastLine = '没拖动东西';
    return false;
  }

  // 把一次点击派给按钮 / 槽位 / 格子
  // 滑条：把 x 换算成 0~1
  function sliderValue(row, x) {
    return Math.max(0, Math.min(1, (x - row.x) / row.w));
  }

  // 按 x 设置某条滑条
  function applySlider(which, x) {
    if (which === 'sfx') { Sound.setMaster(sliderValue(sfxRow, x)); return true; }
    if (which === 'bgm') { Bgm.setVolume(sliderValue(bgmRow, x)); return true; }
    return false;
  }

  function handleTap(x, y) {
    lastLine = '';

    // 菜单打开时：只认弹窗里的东西，其它点击全吞掉
    if (menuOpen) {
      if (inside(x, y, sfxRow)) { applySlider('sfx', x); return true; }
      if (inside(x, y, bgmRow)) { applySlider('bgm', x); return true; }
      if (inside(x, y, menuRestart)) {
        battle.restart();
        setMenu(false);
        return true;
      }
      if (inside(x, y, closeBtn)) { setMenu(false); return true; }
      return true;
    }

    // 菜单按钮：左上角（打开时暂停游戏）
    if (inside(x, y, menuBtn)) {
      setMenu(true);
      return true;
    }

    // 结束了只认重新开始
    if (battle.state === 'over') {
      if (inside(x, y, restartButton)) {
        restartButton.onTap();
        return true;
      }
      return false;
    }

    // 速度按钮：任何时候都能点
    if (inside(x, y, speedBtn)) {
      Speed.cycle();
      lastLine = '速度 ' + Speed.label();
      return true;
    }

    // 按钮是屏幕坐标，不缩放
    if (battle.state === 'build') {
      // 抽奖：没开就进选宝箱，开着就取消恢复
      if (inside(x, y, gachaBtn)) {
        if (battle.gacha.phase === 'off') {
          battle.enterChestSelect();
          lastLine = '选宝箱';
          return true;
        }
        if (battle.gacha.phase === 'chests') {
          battle.exitGacha();     // 返回：恢复抽奖前的卡槽
          lastLine = '返回';
          return true;
        }

        if (battle.gacha.phase === 'result') {
          // 还有免费卡没拿：弹提示，不让返回
          showToast('还有免费的卡牌  未使用', 2000);
          lastLine = '先拿走免费卡';
          return false;
        }

        return false;
      }

      if (battle.gacha.phase === 'off' && inside(x, y, refreshButton)) {
        refreshButton.onTap();
        return true;
      }
      if (inside(x, y, fightButton)) {
        fightButton.onTap();
        return true;
      }
    }

    // 槽位和格子在世界上，先把点击位置换算回世界坐标
    const pt = World.toWorld(x, y);
    const x0 = pt.x;
    const y0 = pt.y;

    // 按下时先记下可能拖的东西，等真移动了才「拔出来」
    pendingCell = null;
    pendingSlot = null;

    // 商店槽位：选中这把武器（拖拽时用来显示跟随图标）
    if (shop && shop.slots) {
      for (let i = 0; i < shop.slots.length; i++) {
        const slot = shop.slots[i];
        if (!inside(x0, y0, slot)) continue;

        // 宝箱阶段：槽位里没有武器，先判抽奖，不能走下面的「槽位空了」
        if (battle.gacha.phase === 'chests') {
          const ok = battle.buyChest(i);
          lastLine = ok ? '开宝箱' : '银币不够';
          return ok;
        }

        // 滚动中不能点
        if (battle.gacha.phase === 'rolling') return false;

        // 正常阶段：卖掉了或没卡就是空的
        if (slot.sold || !slot.weapon) {
          lastLine = '槽位空了';
          return false;
        }

        battle.selectSlot(slot);
        dragDef = slot.weapon;
        pendingSlot = slot;
        lastLine = '选中 ' + slot.weapon.name + ' ' + slot.level + ' 级（' + slot.price + '）';
        return true;
      }
    }

    // 棋盘格子：放武器 / 合成；同时记下拖的什么，供拖拽显示
    for (let i = 0; i < board.cells.length; i++) {
      const cell = board.cells[i];
      if (!inside(x0, y0, cell)) continue;

      if (cell.card) {
        dragDef = cell.card.def;
        pendingCell = cell;
      } else if (battle.selected) {
        dragDef = battle.weaponDef(battle.selected.name, 1);
      }

      const before = cell.card ? cell.card.level : 0;
      const ok = battle.placeWeapon(cell, battle.selected);

      if (!ok) lastLine = cell.card ? '合不了（不同类/满级/没钱）' : '放不了（没钱）';
      else if (before) lastLine = '合成到 ' + cell.card.level + ' 级';
      else lastLine = '放到第 ' + cell.index + ' 格';

      return ok;
    }

    lastLine = '没点中东西';
    return false;
  }

  /* ---------- 挂到两条流水线上 ---------- */
  Ticker.onFrame(function (dt) {
    // 只有战斗阶段才吃速度倍率；备战永远是 1 倍
    Speed.setActive(battle.state === 'battle');
    battle.update(dt);
  });

  // 菜单画在更上层（30），否则会被人物（层 10）盖住
  Overlay.onDraw(function (ctx) {
    if (!menuOpen) return;
    try {
      drawMenu(ctx);
    } catch (e) {
      console.error('[battle-view] 菜单绘制出错：' + ((e && e.stack) || e));
    }
  }, 30);

  // 打开菜单就暂停，关掉就恢复
  function setMenu(open) {
    menuOpen = open;
    if (open) Ticker.pause();
    else Ticker.resume();
  }

  // 绘制里任何错误都要打出来，否则会静默变成「半屏不显示」
  let paintErrLogged = false;
  Overlay.onDraw(function (ctx) {
    try {
      paintAll(ctx);
    } catch (e) {
      if (!paintErrLogged) {
        paintErrLogged = true;
        console.error('[battle-view] 绘制出错：' + ((e && e.stack) || e));
      }
    }
  });

  // 波次日志
  battle.onWaveStart = function (n, count) {
    console.log('[battle] 第 ' + n + ' 波开始，怪物 ' + count + ' 只');
  };
  battle.onWaveEnd = function (n, bonus) {
    console.log('[battle] 第 ' + n + ' 波结束，回到布阵，奖励 +' + (bonus || 0) + ' 银币');
  };
  battle.onOver = function () {
    console.log('[battle] 篝火灭了，本局结束');
  };

  console.log('[battle-view] 按钮 ' + Math.round(leftX) + ',' + Math.round(by) +
    ' 尺寸 ' + Math.round(buttonW) + 'x' + Math.round(buttonH) +
    '；篝火 ' + Math.round(battle.campfire.x) + ',' + Math.round(battle.campfire.y));

  return {
    handleTap: handleTap,
    handlePress: handlePress,
    handleDrag: handleDrag,
    handleDrop: handleDrop,
  };
}

module.exports = { create: create };
