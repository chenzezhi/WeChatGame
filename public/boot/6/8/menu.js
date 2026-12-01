'use strict';

/* ==================== 功能 ====================
 * 第 6 步 8 菜单 —— 齿轮按钮 → 窗口：返回游戏 / 重新开始 / 音乐 / 音效。
 *
 * 打开时把主循环的 update 停掉（runtime 的 '暂停'），画面照常画。
 * 菜单是覆盖层：打开时命中区只剩菜单自己的几行，关掉再还原。
 * ==============================================*/

/* ==================== 约定 ====================
 * 几何全在本文件顶部，改位置只动这几个数（菜单是纯界面，不进数据表）
 * 音量只改 assets 里 audio 对象的 volume；以后加了音乐同样是这一步
 * 事件仍然是数据里定义的（点击菜单 / 点击菜单项），这里只接反应
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var queue = require('../../../support/renderQueue.js');
var hitTest = require('../../../support/hitTest.js');
var drawFrameMod = require('../../../support/drawFrame.js');
var screen = require('../../2/setCoordinateBase.js');
var play = require('../6/play.js');

// 窗口（屏幕比例）
var WIN = { x: 0.14, y: 0.20, w: 0.72, h: 0.52 };

// 四行：前两行是按钮，后两行是滑条
var ROWS = [
  { 键: '返回游戏', 文字: '返回游戏', 图标: '返回', y: 0.10, h: 0.14 },
  { 键: '重新开始', 文字: '重新开始', y: 0.27, h: 0.14 },
  { 键: '游戏音乐', 文字: '游戏音乐', 图标: '音乐图标', y: 0.47, h: 0.12, 滑条: true },
  { 键: '游戏音效', 文字: '游戏音效', 图标: '音效图标', y: 0.66, h: 0.12, 滑条: true },
];

var open = false;
var dragBar = null;      // 正在拖的滑条（'游戏音乐' / '游戏音效'）
var music = 0.6;         // 0~1
var sound = 0.8;         // 0~1

var assets = runtime.get('assets') || {};

// ── 小工具

// 一行在屏幕上的比例矩形
function rowRect(row) {
  return {
    x: WIN.x + WIN.w * 0.06,
    y: WIN.y + WIN.h * row.y,
    w: WIN.w * 0.88,
    h: WIN.h * row.h,
  };
}

// 滑条那块：在文字的**下面**，不压字
function barRect(row) {
  var r = rowRect(row);
  return { x: r.x, y: r.y + r.h * 0.55, w: r.w, h: r.h * 0.34 };
}

// 音量值
function valueOf(key) {
  return key === '游戏音乐' ? music : sound;
}

function setValue(key, v) {
  var x = Number(v);
  if (!isFinite(x)) return;
  if (x < 0) x = 0;
  if (x > 1) x = 1;

  if (key === '游戏音乐') music = x;
  else sound = x;

  applyVolume();
}

// 把音量刷下去：音效一个值，音乐交给 6/14 的 BGM 模块
function applyVolume() {
  var k;

  for (k in assets) {
    if (!Object.prototype.hasOwnProperty.call(assets, k)) continue;
    if (k === 'bgm1') continue;          // 音乐不归这里管

    var a = assets[k];
    if (!a || !a.audio) continue;

    try {
      a.audio.volume = sound;
    } catch (e) {
      // 有的音频对象不给设，忽略
    }
  }

  hooks.emit('音量:音乐', music);
}

// ── 开关

function openMenu() {
  if (open) return;
  open = true;
  runtime.set('暂停', true);
  rebuildMenuHit();
}

function closeMenu() {
  if (!open) return;
  open = false;
  dragBar = null;
  runtime.set('暂停', false);
  play.rebuildHit();
}

// 菜单打开时，命中区只留菜单的行
function rebuildMenuHit() {
  hitTest.clear();

  for (var i = 0; i < ROWS.length; i++) {
    var row = ROWS[i];
    hitTest.register({
      rect: rowRect(row),
      名字: '菜单:' + row['键'],
      点击: '点击菜单项',
      拖动: row['滑条'] ? '拖滑条' : '',
    });
  }
}

// ── 事件

hooks.on('点击菜单', openMenu);

hooks.on('点击菜单项', function (e) {
  var name = String(e.名字 || '');

  if (name === '菜单:返回游戏') {
    closeMenu();
    return;
  }

  if (name === '菜单:重新开始') {
    closeMenu();
    hooks.emit('重新开始', 0);
    if (play.reset) play.reset();
    console.log('[menu] 重新开始');
    return;
  }

  // 点滑条那两行：直接把音量点到位置
  if (name === '菜单:游戏音乐' || name === '菜单:游戏音效') {
    setFromTouch(name.slice(3), e.x);
  }
});

hooks.on('按下', function (e) {
  if (!open) return;

  var name = String(e.名字 || '');
  if (name.indexOf('菜单:游戏') !== 0) return;

  dragBar = name.slice(3);
  setFromTouch(dragBar, e.x);
});

hooks.on('拖滑条', function (e) {
  if (!open || !dragBar) return;
  setFromTouch(dragBar, e.x);
});

hooks.on('抬起', function () { dragBar = null; });
hooks.on('取消', function () { dragBar = null; });

// 手指的 x（比例）→ 滑条值
function setFromTouch(key, x) {
  var row = null;
  var i;

  for (i = 0; i < ROWS.length; i++) {
    if (ROWS[i]['键'] === key) row = ROWS[i];
  }

  if (!row) return;

  var b = barRect(row);
  setValue(key, (x - b.x) / b.w);
}

// ── 绘制（一个常驻项，关着就什么都不画）

function draw(c) {
  if (!open) return;

  var w = screen.screenW;
  var h = screen.screenH;
  var win = {
    x: WIN.x * w,
    y: WIN.y * h,
    w: WIN.w * w,
    h: WIN.h * h,
  };

  // 压暗整屏
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.fillRect(0, 0, w, h);

  // 窗口底图
  var bg = assets['菜单背景'];
  if (bg && bg.img) {
    drawFrameMod.drawFrame(c, bg, 'default', win);
  } else {
    c.fillStyle = 'rgba(40,30,20,0.95)';
    c.fillRect(win.x, win.y, win.w, win.h);
  }

  var i;

  for (i = 0; i < ROWS.length; i++) {
    var row = ROWS[i];
    var r = rowRect(row);

    // 注意：r 是**比例**，字号和坐标都要乘屏幕尺寸，否则字号是 0
    var rh = r.h * h;                 // 行高（像素）
    // 滑条行的文字往上，滑条占下半行；普通行居中
    var ry = (r.y + r.h * (row['滑条'] ? 0.26 : 0.5)) * h;
    var rx = r.x * w;

    // 行图标（音乐 / 音效 / 返回）
    var icon = row['图标'] ? assets[row['图标']] : null;

    if (icon && icon.img) {
      var iw = rh * 0.8;
      drawFrameMod.drawFrame(c, icon, 'default', { x: rx, y: ry - iw / 2, w: iw, h: iw });
      rx += iw * 1.25;
    }

    c.font = 'bold ' + Math.round(rh * 0.5) + 'px sans-serif';
    c.fillStyle = '#ffe9c0';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(row['文字'], rx, ry);

    if (!row['滑条']) continue;

    // 滑条：槽 + 已填部分 + 圆点
    var b = barRect(row);
    var v = valueOf(row['键']);
    var bx = b.x * w;
    var by = b.y * h;
    var bw = b.w * w;
    var bh = b.h * h;

    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillRect(bx, by, bw, bh);

    c.fillStyle = '#f0b24a';
    c.fillRect(bx, by, bw * v, bh);

    c.beginPath();
    c.arc(bx + bw * v, by + bh / 2, bh * 0.9, 0, Math.PI * 2);
    c.fillStyle = '#fff3d0';
    c.fill();
  }

  c.restore();
}

queue.add({ 层: queue.LAYER.log + 1, draw: draw });

applyVolume();

module.exports = {
  open: openMenu,
  close: closeMenu,
  music: function () { return music; },
  sound: function () { return sound; },
};
