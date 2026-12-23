'use strict';

/* ==================== 功能 ====================
 * 第 6 步 3 建对象 —— 按数据造出场景对象，并且把要画的东西登记进渲染队列。
 *
 * 场景对外只有一个方法：update(dt)。
 * 画不在这里：这里只负责"造"和"报名"，以及每帧改一改状态。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var queue = require('../../../support/renderQueue.js');
var layout = require('../../../support/layout.js');
var textToGrid = require('../../../support/textToGrid.js');
var screen = require('../../2/setCoordinateBase.js');
var screenLog = require('../../1/enableScreenLog.js');
var drawFrame = require('../../../support/drawFrame.js').drawFrame;
var drawCard = require('../../../support/drawCard.js').drawCard;
var hooks = require('../../../support/hooks.js');
var tick = require('../../../support/tick.js');
var anim = require('../../../support/anim.js');
var world = require('../../../support/world.js');
var place = require('../../../support/place.js');
var tables = require('../../../support/tables.js');   // 盒子模型那一层不调用了，直接按屏幕比例摆
var dispatch = require('../../../support/dispatch.js');
require('./kinds/index.js');   // 登记各类型，副作用

/* ==================== 约定 ====================
 * 输入：runtime 的 'data'（网格 / 清单 / 图集帧表）、'assets'（素材对象）
 * 产出：runtime 的 'scene'（场景对象），以及若干条渲染队列项
 * 场景形状固定：{ update(dt) }，别的方法不加
 * 位置一律用 0~1 比例，换像素只在 toPixel 和 screen.px 里做
 * 字符 → 帧名的对应关系是本项目的事，全集中在这里
 * ==============================================*/

// 字符 → 图集帧名。没映射到的字符不画，空着就是镂空
var CELL_FRAME = {
  g: 'gridBg1',   // 草地
};

// 字符 → 颜色：没图集时的兜底，键要和上面保持一致
var COLORS = {
  g: '#7ac46b',
};

// 日志层的排版参数
var LOG_LINE_H = 14;   // 行高，单位逻辑像素
var LOG_PAD = 6;       // 底条内边距
var LOG_MAX = 8;       // 最多显示几行，超了丢最早的

// 人物宽度，占屏宽的比例。其余参数都来自数据
var PLAYER_W = 0.14;

// 人物状态：站在哪、要去路径上的第几个点、多快
var player = {
  x: 0.5,        // 当前横坐标，比例
  y: 0.9,        // 当前纵坐标（脚底），比例
  at: 0,         // 路径上的第几个目标
  speed: 2,      // 每秒走几格
  cellPx: 100,   // 一格多少像素，摆位时算出来
  path: [],      // 格子编号序列
};

// 格子列表的引用，update 里要用
var allBlocks = [];

// 算棋盘区域：位置和宽度都来自数据，高度按"格子是正方形"反算
// grid - { w, h } 网格尺寸
// area - { x, y, w }，x / y 是棋盘**左上角**，比例（和盒子规范一致）
// 返回 { x, y, w, h }，比例坐标
function boardArea(grid, area) {
  area = area || {};

  var w = Number(area['宽']) > 0 ? Number(area['宽']) : 0.8;        // 宽度，比例
  var left = isFinite(Number(area['横坐标'])) ? Number(area['横坐标']) : 0;  // 左边缘
  var top = isFinite(Number(area['纵坐标'])) ? Number(area['纵坐标']) : 0;   // 上边缘

  if (!grid || !grid.w || !grid.h) {
    return { x: left, y: top, w: w, h: w };
  }

  var cellPx = screen.px(w, 'x') / grid.w;   // 每格多少像素宽
  var h = cellPx * grid.h / screen.screenH;  // 整个棋盘占屏幕高度的比例

  return { x: left, y: top, w: w, h: h };
}

// 按父子层级重排：父在子前，兄弟保持数据顺序（先序遍历）
// 为什么要这一步：队列同层是"后加的盖在上面"，所以画顺序 = 造的顺序。
// 父必须画在子底下（底图不能被自己装的卡槽盖住），这件事由这里保证，
// 不靠人在表里排版；跨表也成立（父在 A 表、子在 B 表也没关系）。
// objs - 界面对象数组
// 返回 重排后的数组（新数组，不改原数组顺序）
function preorder(objs) {
  var byName = {};
  var kids = {};
  var i;

  for (i = 0; i < objs.length; i++) byName[objs[i]['名字']] = objs[i];

  for (i = 0; i < objs.length; i++) {
    var p = objs[i]['父'] || '-';

    // 父不是界面对象（棋盘、人物之类）就当挂在屏幕上
    if (!byName[p]) p = '-';

    if (!kids[p]) kids[p] = [];
    kids[p].push(objs[i]);
  }

  var out = [];

  // 走一遍：父先入队，再往下走子
  function walk(name) {
    var list = kids[name];
    if (!list) return;

    for (var k = 0; k < list.length; k++) {
      var o = list[k];

      // 父子互相引用时防止绕死
      if (o.__done) continue;
      o.__done = true;

      out.push(o);
      walk(o['名字']);
    }
  }

  walk('-');

  for (i = 0; i < objs.length; i++) delete objs[i].__done;

  return out;
}

// 从统一的对象数组里挑出某一类型的第一个
// rows - 对象数组
// type - 类型名
// 返回 对象，找不到返回 null
function pick(rows, type) {
  for (var i = 0; i < rows.length; i++) {
    if (rows[i]['类型'] === type) return rows[i];
  }
  return null;
}

// 棋盘数据 → 网格
// board - 类型为 board 的那一行
// 布局用 / 分行
function gridOf(board) {
  if (!board || !board['布局']) return textToGrid.parse('');
  return textToGrid.parse(String(board['布局']).split('/').join('\n'));
}

// 按数据造出格子列表
// 返回 [{ ch: 字符, rect: 比例矩形 }, …]，行优先
function buildBlocks() {
  var blocks = [];
  var data = runtime.get('data') || {};
  var rows = data.rows || [];
  var board = pick(rows, 'board');
  var grid = gridOf(board);

  // 没有棋盘就返回空，别让后面的步骤崩
  if (!grid || !grid.w || !grid.h) return blocks;

  var area = board || {};
  var rects = layout.grid(boardArea(grid, area), grid.h, grid.w, Number(area['间距']) || 0);

  // 行优先配对：第 i 块 = 第 y 行第 x 列
  for (var y = 0; y < grid.h; y++) {
    for (var x = 0; x < grid.w; x++) {
      var i = y * grid.w + x;
      if (i >= rects.length) break;

      blocks.push({
        ch: textToGrid.at(grid, x, y), // 这一格是什么
        rect: rects[i],                // 这一格画在哪
      });
    }
  }

  return blocks;
}

// 比例矩形 → 逻辑像素
// rect - { x, y, w, h }，0~1 比例
// 返回 { x, y, w, h }，逻辑像素
function toPixel(rect) {
  return {
    x: screen.px(rect.x, 'x'),
    y: screen.px(rect.y, 'y'),
    w: screen.px(rect.w, 'x'),
    h: screen.px(rect.h, 'y'),
  };
}

// 逻辑像素矩形 → 比例
// rect - { x, y, w, h }，像素
// 返回 { x, y, w, h }，0~1 比例
// 命中判定只认比例：触摸进来就是比例，两边得是同一把尺子
function toRatio(rect) {
  return {
    x: rect.x / screen.screenW,
    y: rect.y / screen.screenH,
    w: rect.w / screen.screenW,
    h: rect.h / screen.screenH,
  };
}

// 取一个数据字段，空字符串和 "-" 都算没写
// v - 表里读出来的原始值
// 返回 去完空白的字符串，没写就是 ''
function textOf(v) {
  var s = String(v === undefined || v === null ? '' : v).trim();
  return s === '-' ? '' : s;
}

// 取格子要用的素材：图（来自 assets）+ 帧表（来自 data）
// 两样都有才算数，缺一样就返回 null，由调用方退回颜色
function cellAsset() {
  var assets = runtime.get('assets') || {};
  var data = runtime.get('data') || {};
  var img = assets.map;
  if (!img || !img.img || !data.frames) return null;
  return { img: img.img, frames: data.frames };
}

// 画棋盘：有图集就贴图，没有就涂颜色
// ctx      - 2D 上下文
// blocks   - 格子列表
// asset    - { img, frames } 或 null
function drawBlocks(ctx, blocks, asset) {
  for (var i = 0; i < blocks.length; i++) {
    var p = toPixel(blocks[i].rect);
    var ch = blocks[i].ch;

    if (asset) {
      // 有帧名的才画；没映射的字符留空 → 就是镂空
      if (!CELL_FRAME[ch]) continue;
      drawFrame(ctx, asset, CELL_FRAME[ch], p);
    } else {
      if (!COLORS[ch]) continue;
      ctx.fillStyle = COLORS[ch];
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }
  }
}

// 画人物：按当前横坐标贴图，宽度固定，高度按图片比例算
// ctx - 2D 上下文
function drawPlayer(ctx) {
  var assets = runtime.get('assets') || {};
  var girl = assets.girl;

  // 没有素材就什么都不画，别崩
  if (!girl || !girl.img) return;

  var w = screen.px(PLAYER_W, 'x');
  var h = w * (girl.img.height || 1) / (girl.img.width || 1);

  // 待机/走路的小动作：上下浮动 + 左右微摆（旧项目 player.js 的 bob / sway）
  var t = Date.now();
  var bob = Math.sin(t / 520 * Math.PI * 2) * h * 0.06;
  var sway = Math.sin(t / 760 * Math.PI * 2) * 4 * Math.PI / 180;

  var cx = screen.px(player.x, 'x');
  var feet = screen.px(player.y, 'y');

  ctx.save();
  ctx.translate(cx, feet - bob);
  ctx.rotate(sway);

  drawFrame(ctx, girl, 'default', {
    x: -w / 2,
    y: -h,
    w: w,
    h: h,
  });

  ctx.restore();
}

// 画屏幕日志：贴在最上面一层
// ctx - 2D 上下文
function drawLog(ctx) {
  var lines = screenLog.lines;
  if (!lines.length) return;

  var start = Math.max(0, lines.length - LOG_MAX);
  var count = lines.length - start;
  var w = screen.screenW;

  ctx.save();

  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, w, count * LOG_LINE_H + LOG_PAD * 2);

  ctx.font = '11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  for (var i = start; i < lines.length; i++) {
    ctx.fillStyle = lines[i].isError ? '#ff8080' : '#7bd88f';
    ctx.fillText(lines[i].text.slice(0, 60), LOG_PAD, LOG_PAD + (i - start) * LOG_LINE_H);
  }

  ctx.restore();
}

// 取某个格子的中心点
// blocks - 格子列表，编号从 1 开始（= 数组下标 + 1）
// n      - 格子编号
// 返回 { x, y } 比例坐标；编号越界返回 null
function cellCenter(blocks, n) {
  var b = blocks[n - 1];
  if (!b) return null;
  return {
    x: b.rect.x + b.rect.w / 2,
    y: b.rect.y + b.rect.h / 2,
  };
}

// 按数据摆好人物：路径 + 速度 + 起始位置
// blocks - 格子列表
// cfg    - 数据里的 player 对象 { speed, path }
function initPlayer(blocks, cfg) {
  cfg = cfg || {};

  player.path = cfg.path || [];
  player.speed = (cfg.speed > 0) ? cfg.speed : 2;

  // 一格多少像素：速度写"每秒几格"，乘这个才是像素
  player.cellPx = blocks.length ? screen.px(blocks[0].rect.w, 'x') : 100;

  // 人已经站在第一个格子上了，所以第一个目标应该是第 2 个
  // 否则第一帧就判定"到达"，会白播一次音效
  player.at = player.path.length > 1 ? 1 : 0;

  // 起点：路径的第一个格子；没有路径就停在中间
  var first = cellCenter(blocks, player.path[0]);
  if (first) {
    player.x = first.x;
    player.y = first.y;
  }
}

// 推进人物：朝当前目标格子的中心走，走到了就换下一个
// dt - 距上一帧的毫秒数
function updatePlayer(dt) {
  if (!player.path.length) return;

  var t = cellCenter(allBlocks, player.path[player.at % player.path.length]);
  if (!t) {
    player.at = (player.at + 1) % player.path.length;
    return;
  }

  // 走路在像素里算：比例坐标横竖换成像素不一样（短边/长边）
  // 在比例里算速度，竖着会比横着快 1.78 倍
  var tx = screen.px(t.x, 'x');
  var ty = screen.px(t.y, 'y');
  var px = screen.px(player.x, 'x');
  var py = screen.px(player.y, 'y');

  var dx = tx - px;
  var dy = ty - py;
  var d = Math.sqrt(dx * dx + dy * dy);   // 还差多少像素

  // 速度单位是"每秒几格" → 每毫秒走 格数 × 一格像素 / 1000
  // 加速卡（6-7 每帧写的倍率）在这里生效：不改数据，只乘一下
  var boost = Number(runtime.get('玩家速度倍')) || 1;
  var step = player.speed * boost * player.cellPx * dt / 1000;

  // 这一步就能走到：落到格心，换下一个目标
  if (d <= step) {
    var arrived = player.path[player.at % player.path.length];

    player.x = t.x;
    player.y = t.y;
    player.at = (player.at + 1) % player.path.length;

    // 只说"到了哪一格"，谁要响应不归这里管
    hooks.emit('到达格子', arrived);
    return;
  }

  // 按方向走一步，再换回比例坐标
  px += dx / d * step;
  py += dy / d * step;
  player.x = px / screen.screenW;
  player.y = py / screen.screenH;
}

// 路径文本 → 格子编号数组
// text - 形如 '1-2-3'
// 返回 数字数组
function parsePath(text) {
  var parts = String(text || '').split('-');
  var out = [];

  for (var i = 0; i < parts.length; i++) {
    var n = Number(parts[i]);
    if (n > 0) out.push(n);
  }

  return out;
}

// 收集能点的东西：命中判定按这个顺序登记，后登记的盖在上面
// 所以先格子（棋盘层）再界面对象（界面层），和队列里的先后一致
// blocks - 格子列表，rect 已经是比例
// board  - 棋盘那一行，它的 点击 列就是格子的事件名
// objs   - 界面对象数组，rect 是像素
// 返回 [{ rect(比例), 名字, 点击, 拖动 }, …]
function listClickable(blocks, board, objs) {
  var out = [];
  var i;

  // 格子：整个棋盘共用一个事件名，点哪格就把格子编号放进名字里
  var cell = textOf(board && board['点击']);
  if (cell) {
    for (i = 0; i < blocks.length; i++) {
      out.push({
        rect: blocks[i].rect,
        名字: '格子' + (i + 1),
        点击: cell,
        拖动: '',
      });
    }
  }

  // 界面对象：事件名写在自己的 点击 / 拖动 里，两个都没写就点不到
  for (i = 0; i < objs.length; i++) {
    var o = objs[i];
    if (!o.rect) continue;

    var tap = textOf(o['点击']);
    var drag = textOf(o['拖动']);
    if (!tap && !drag) continue;

    out.push({
      rect: toRatio(o.rect),
      名字: o['名字'],
      点击: tap,
      拖动: drag,
    });
  }

  return out;
}

// 造场景
function create() {
  var blocks = buildBlocks();
  var assets = runtime.get('assets') || {};
  var cells = cellAsset();
  var data = runtime.get('data') || {};
  var rows = data.rows || [];

  // 人物：按数据摆位（路径、速度、起点）
  var playerCfg = pick(rows, 'player') || {};

  allBlocks = blocks;
  initPlayer(blocks, {
    path: parsePath(playerCfg['路径']),
    speed: Number(playerCfg['速度']) || 2,
  });

  // 报名：底图层，铺满整个屏幕
  if (assets.bg) {
    queue.add({
      层: queue.LAYER.bg,
      draw: function (ctx) {
        drawFrame(ctx, assets.bg, 'default', {
          x: 0, y: 0, w: screen.screenW, h: screen.screenH,
        });
      },
    });
  }

  // 报名：棋盘层
  queue.add({
    层: queue.LAYER.board,
    draw: function (c) {
      var opened = world.begin(c);   // 棋盘跟战场一起缩放
      drawBlocks(c, blocks, cells);
      world.end(c, opened);
    },
  });

  // 报名：人物层
  if (assets.girl) {
    queue.add({
      层: queue.LAYER.player,
      draw: function (c) {
        var opened = world.begin(c);
        drawPlayer(c);
        world.end(c, opened);
      },
    });
  }

  // 界面对象：算盒子 → 按类型分发（处理函数自己往队列里加）
  // 处理函数要用的东西全部从这里注入，它们自己不 import
  // 界面对象 = 所有登记过处理函数的类型（board / player / image 之类不归界面管）
  var objs = [];

  for (var ri = 0; ri < rows.length; ri++) {
    if (dispatch.has(rows[ri]['类型'])) objs.push(rows[ri]);
  }

  // 父先子后：画顺序 = 造的顺序，底图永远在自己的内容底下
  objs = preorder(objs);
  // 可见性：数据里写了 组 的对象，在战斗进行中不画（商店要整块隐藏）
  // kinds 只问 ctx.可见(obj)，不认识"商店"这两个字是怎么回事
  function visible(obj) {
    if (!obj || !obj['组'] || obj['组'] === '-') return true;
    if (!runtime.get('战斗进行中')) return true;
    return false;
  }

  var ctx = {
    screen: screen,
    可见: visible,
    world: world,
    assets: assets,
    frames: data.frames || {},
    queue: queue,
    drawFrame: drawFrame,
    drawCard: drawCard,
    anim: anim,
  };

  // 只写宽度或只写高度时，用素材本身的宽高比补齐另一边
  function aspectOf(obj) {
    var data = runtime.get('data') || {};

    // 图集帧优先：画的是这一帧，就按这一帧的比例
    var f = obj.帧 && data.frames ? data.frames[obj.帧] : null;
    if (f && f.w > 0 && f.h > 0) return { w: f.w, h: f.h };

    var a = assets[obj.图];
    if (a && a.img && a.img.width > 0) return { w: a.img.width, h: a.img.height };

    return null;
  }

  place.build(tables.get('布局'), objs, aspectOf);   // 键名从表来，工具里不写死

  for (var oi = 0; oi < objs.length; oi++) {
    dispatch.run(objs[oi].类型, objs[oi], ctx);
  }

  // 第二趟：文字层。谁写了文字谁上，不写字的不画
  // 放在第一趟之后，保证文字永远盖在盒子上面
  for (var ti = 0; ti < objs.length; ti++) {
    if (!objs[ti].rect) continue;
    dispatch.run('text', objs[ti], ctx);
  }

  // 报名：日志层，永远最上
  // queue.add({
  //  层: queue.LAYER.log,
  //  draw: drawLog,
  //});

  // 名字 → 界面对象：接线要按名字找对象（改它身上的 帧 之类）
  var byName = {};
  for (var bi = 0; bi < objs.length; bi++) byName[objs[bi]['名字']] = objs[bi];

  return {
    blocks: blocks,

    // 能点的东西：第 6 步 5 拿去登记命中区
    clickable: listClickable(blocks, pick(rows, 'board'), objs),

    // 界面对象索引：按压换帧、改状态都从这里拿
    objects: byName,

    // 推进逻辑：人物走路 + 所有登记过每帧的东西（怪物、子弹、拖动检查…）
    update: function (dt) {
      updatePlayer(dt);
      tick.run(dt);
    },
  };
}

// 造好就登记，第 7 步从 'scene' 取
var SCENE = create();
runtime.set('scene', SCENE);

// 打点：队列里排了几项，顺序是什么（从下到上）
var ITEMS = queue.list();
var LAYERS = [];
for (var i = 0; i < ITEMS.length; i++) LAYERS.push(ITEMS[i].层);
console.log('[scene] 队列 ' + ITEMS.length + ' 项，层号 ' + LAYERS.join(','));
console.log('[scene] 可点 ' + SCENE.clickable.length + ' 处');
