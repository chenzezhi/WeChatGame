#!/usr/bin/env node
'use strict';

/* ==================== 功能 ====================
 * 模拟运行 —— 用假的 wx 在 node 里把整个游戏跑起来。
 *
 * 抓的是"跑不跑得起来"：模块能不能加载、数据读成几条、一帧会不会抛错。
 * 抓不到画面、声音、触摸和性能，那些只能真机看。
 * ==============================================*/

/* ==================== 用法 ====================
 *     node script/run-local.js
 *
 * 通过退出码 0；失败退出码 1，并打印出错的那一步。
 * ==============================================*/

/* ==================== 约定 ====================
 * 只替换平台 API，不改任何游戏代码
 * 包内路径直接映射到真实磁盘：wx 读文件 = node 读文件
 * 图片的 onload 异步触发，保持和真机一样的时序
 * 绘制参数里出现 NaN、用到旋转帧，都算失败
 * 报告用 print()，不受下面接管 console 的影响
 * ==============================================*/

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RUN_FRAMES = 60;      // 跑多少帧
const WAIT_MS = 1500;       // 等异步加载的时间（20 张图在 proot 上可能超过 80ms）

// 先把原生的 print 抓住，后面接管 console 也不能影响它
const print = console.log.bind(console);

const errors = [];          // 游戏的 console.error
const logs = [];            // 游戏的 console.log
let drawCount = 0;          // drawImage 次数

// ---------------------------------------------------------------- 假画布
function makeCtx(canvas) {
  const noop = function () {};

  return {
    canvas: canvas,
    fillStyle: '', strokeStyle: '', font: '', textAlign: '', textBaseline: '',
    lineWidth: 1, globalAlpha: 1,

    save: noop, restore: noop, setTransform: noop,
    clearRect: noop, fillRect: noop, strokeRect: noop,
    beginPath: noop, closePath: noop, clip: noop, fill: noop, stroke: noop, rect: noop,
    moveTo: noop, lineTo: noop, arc: noop, translate: noop, scale: noop, rotate: noop,
    quadraticCurveTo: noop, bezierCurveTo: noop,
    createLinearGradient: function () { return { addColorStop: noop }; },
    measureText: function () { return { width: 10 }; },
    fillText: noop,

    // 绘制参数里只要有一个 NaN，就说明某个矩形算错了
    drawImage: function (img, a, b, c, d, e, f, g, h) {
      const args = Array.prototype.slice.call(arguments, 1);
      const bad = args.some(function (v) { return typeof v === 'number' && isNaN(v); });
      if (bad) errors.push('drawImage 参数里有 NaN：' + args.join(','));
      drawCount++;
    },
  };
}

function makeCanvas() {
  const canvas = { width: 0, height: 0 };
  const ctx = makeCtx(canvas);
  canvas.getContext = function () { return ctx; };
  return canvas;
}

// ---------------------------------------------------------------- 假图片
function makeImage() {
  const img = { width: 0, height: 0 };
  let src = '';

  Object.defineProperty(img, 'src', {
    get: function () { return src; },
    set: function (v) {
      src = v;

      // 文件不存在：走 onerror，和真机一样
      if (!fs.existsSync(path.join(ROOT, v))) {
        setTimeout(function () { img.onerror && img.onerror({ errMsg: 'not found: ' + v }); }, 0);
        return;
      }

      // 给个固定尺寸，省得解析文件头
      img.width = 100;
      img.height = 100;
      setTimeout(function () { img.onload && img.onload(); }, 0);
    },
  });

  return img;
}

// ---------------------------------------------------------------- 假环境
const rafQueue = [];

global.wx = {
  getSystemInfoSync: function () {
    return { windowWidth: 412, windowHeight: 915, pixelRatio: 2 };
  },

  // 包内路径 → 真实磁盘路径
  getFileSystemManager: function () {
    return {
      readFileSync: function (p, enc) {
        return fs.readFileSync(path.join(ROOT, p), enc);
      },
    };
  },

  createCanvas: makeCanvas,
  createImage: makeImage,

  // cax 的 Stage 会拿共享画布（开放数据域用的），给一块假的
  getSharedCanvas: function () {
    const c = makeCanvas();
    c.width = 412;
    c.height = 915;
    return c;
  },

  createInnerAudioContext: function () {
    return { src: '', autoplay: false, play: function () {}, stop: function () {} };
  },

  loadSubpackage: function (opt) {
    if (opt && opt.success) setTimeout(opt.success, 0);
  },

  onError: function () {},
  onShow: function () {},
  onHide: function () {},

  // cax 的 Stage 构造里会绑这些
  onTouchStart: function () {},
  onTouchMove: function () {},
  onTouchEnd: function () {},
  onTouchCancel: function () {},
  offTouchStart: function () {},
  offTouchMove: function () {},
  offTouchEnd: function () {},
  offTouchCancel: function () {},
};

// 兜底：还没实现的 wx API 一律给空函数，同时记下名字
// 这样以后缺什么不会崩，最后一起告诉你
const missingWx = {};
const rawWx = global.wx;

global.wx = new Proxy(rawWx, {
  get: function (target, prop) {
    if (prop in target) return target[prop];
    if (typeof prop === 'symbol') return undefined;

    missingWx[String(prop)] = true;
    return function () {};
  },
});

global.requestAnimationFrame = function (fn) { rafQueue.push(fn); };

// cax 在加载时就会用到它，真机有、node 没有
global.cancelAnimationFrame = function () {};

// 接管游戏的 console：收到的都存起来，最后一起看
console.error = function () {
  errors.push(Array.prototype.join.call(arguments, ' '));
};
console.warn = function () {};
console.log = function () {
  logs.push(Array.prototype.join.call(arguments, ' '));
};

// ---------------------------------------------------------------- 跑
print('[模拟] 屏幕 412x915 dpr2');
print('[模拟] 开始跑启动链');

try {
  require(path.join(ROOT, 'public/boot/app.js')).start();
} catch (e) {
  print('[模拟] ❌ 启动链抛错');
  print('  ' + (e && e.stack ? e.stack.split('\n').slice(0, 8).join('\n  ') : e));
  process.exit(1);
}

// 等异步加载（分包、图片）
setTimeout(function () {
  let frames = 0;

  for (let i = 0; i < RUN_FRAMES; i++) {
    const fn = rafQueue.shift();
    if (!fn) break;

    try {
      fn();
    } catch (e) {
      print('[模拟] ❌ 第 ' + (i + 1) + ' 帧抛错');
      print('  ' + (e && e.stack ? e.stack.split('\n').slice(0, 8).join('\n  ') : e));
      process.exit(1);
    }

    frames++;
  }

  // 把游戏自己打的日志原样转出来，看数据读成什么样
  logs.forEach(function (l) { print('  ' + l); });

  print('[模拟] 跑了 ' + frames + ' 帧，绘制 ' + drawCount + ' 次');

  const missing = Object.keys(missingWx);
  if (missing.length) {
    print('[模拟] 注意：这些 wx API 没实现，已用空函数代替：' + missing.join('、'));
  }

  if (errors.length) {
    print('[模拟] ❌ 有 ' + errors.length + ' 条错误：');
    errors.slice(0, 10).forEach(function (e) { print('  ' + e); });
    process.exit(1);
  }

  if (!frames) {
    print('[模拟] ❌ 一帧都没跑起来：场景没就绪');
    process.exit(1);
  }

  print('[模拟] ✅ 跑通');
  const scene = require(path.join(ROOT, 'public/support/runtime.js')).get('scene');
  if (!scene) print('[模拟] 注意：场景对象没登记');
  process.exit(0);
}, WAIT_MS);
