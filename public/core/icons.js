'use strict';

/* ==================== 功能 ====================
 * Icons —— 单张 png 图标
 *
 * 按 key 取一张图，等比缩放后居中画出来。
 * 图还没加载好时返回 false，调用方可以退回代码画的形状。
 * ==============================================*/

/* ==================== 用法 ====================
 * const Icons = require('./icons.js');
 * Icons.load(ICONS);                     // 启动时一次性加载
 * if (!Icons.draw(ctx, 'coin', cx, cy, 40)) { ...画代码的兜底... }
 * ==============================================*/

/* ==================== 注意 ====================
 * 只支持 png/jpg 单图，切成多帧的不归这里管（那是精灵图的事）。
 * 缺失或加载失败的 key，draw 会直接返回 false，不会抛错。
 * ==============================================*/

const texture = require('./texture.js');

// key -> { image, width, height }
const cache = {};

let conf = null;

// 加载所有图标
// cfg - public/config/icons.js
function load(cfg) {
  conf = cfg || {};

  const keys = Object.keys(conf);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const path = conf[key];
    if (!path) continue;

    (function (k, p) {
      texture.load(
        p,
        function (t) {
          cache[k] = { image: t.image, width: t.width, height: t.height };
        },
        function (err) {
          console.warn('[icons] ' + k + ' 加载失败：' + err.message);
        }
      );
    })(key, path);
  }
}

// 画一个图标
// ctx - 画布上下文
// key - config/icons.js 里的键名
// cx, cy - 中心点，单位 px
// size - 目标高度，单位 px
// 返回 true 表示画出来了
function draw(ctx, key, cx, cy, size) {
  const it = cache[key];
  if (!it || !it.image || !it.width) return false;

  const dh = size;
  const dw = dh * (it.width / it.height);

  ctx.drawImage(it.image, cx - dw / 2, cy - dh / 2, dw, dh);
  return true;
}

// 取原始图片和尺寸（要自己控制铺法时用）
// key - config/icons.js 里的键名
// 返回 { image, width, height }，没加载好返回 null
function image(key) {
  const it = cache[key];
  if (!it || !it.image) return null;
  return it;
}

// 图标是否就绪
function ready(key) {
  return !!cache[key];
}

module.exports = { load: load, draw: draw, ready: ready, image: image };
