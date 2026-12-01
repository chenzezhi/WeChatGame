'use strict';

/* ==================== 功能 ====================
 * 命中判定 —— 一个坐标，问"点到谁了"。
 *
 * 只回答点到谁，不知道点到之后该干什么。
 * 认识矩形，不认识游戏（商店 / 卡槽 / 格子对它都一样）。
 * ==============================================*/

/* ==================== 用法 ====================
 * var hitTest = require('./hitTest.js');
 *
 * 登记（重建场景前先 clear）
 *     hitTest.register({ rect: r, 名字: '刷新', 点击: '点击刷新', 拖动: '' });
 *
 * 查询
 *     hitTest.at(0.5, 0.8)   → 命中的那一项；没命中返回 null
 * ==============================================*/

/* ==================== 约定 ====================
 * rect 一律 0~1 比例，和触摸、盒子同一把尺子
 * 后登记的盖在上面：登记顺序 = 画面上的先后，和渲染队列同一条规矩
 * 从最后一个往前测，命中即停 —— 这就是"点透"的标准解法
 * 只认矩形，不认形状（圆、多边形以后再说）
 * 不查重：调用方每次重建之前自己 clear
 * ==============================================*/

// 按登记顺序存，最后一个在最上面
var spots = [];

// 登记一个可点的区域
// item - { rect: { x, y, w, h }, 名字, 点击, 拖动 }，rect 是比例
function register(item) {
  if (!item || !item.rect) return;
  if (!(item.rect.w > 0) || !(item.rect.h > 0)) return;

  spots.push(item);
}

// 这个坐标点到了谁
// x, y - 比例坐标 0~1
// 返回 命中的那一项；没命中返回 null
function at(x, y) {
  for (var i = spots.length - 1; i >= 0; i--) {
    var r = spots[i].rect;

    if (x < r.x || x > r.x + r.w) continue;
    if (y < r.y || y > r.y + r.h) continue;

    return spots[i];
  }

  return null;
}

// 清空登记，重建场景时用
function clear() {
  spots.length = 0;
}

module.exports = {
  register: register,
  at: at,
  clear: clear,
};
