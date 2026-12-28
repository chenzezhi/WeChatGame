'use strict';

/* ==================== 功能 ====================
 * 渲染队列 —— 存"要画的东西"，始终保持按层号有序。
 *
 * 只存和排：不画、不认识 ctx、不认识内容。
 * ==============================================*/
/* ==================== 用法 ====================
 * var queue = require('./renderQueue.js');
 *
 * 报名（层号取 LAYER，不写裸数字）
 *     var item = { layer: queue.LAYER.board, draw: function (ctx) { ... } };
 *     queue.add(item);
 *
 * 退场（怪物死了、卡牌用了）。要留着手里的 item 才能退
 *     queue.remove(item);   → true 表示真删掉了
 *
 * 取排好的列表（渲染器用）
 *     queue.list()   → 从下到上的数组
 * ==============================================*/

/* ==================== 约定 ====================
 * 项的形状固定：{ layer, draw(ctx) }
 * layer 一律用 LAYER 常量，中间留空档方便以后插层
 * 同层按加入先后，后加入的盖在上面
 * add 时插到正确位置，list 不排序（每帧零排序成本）
 * remove 按引用认项，不按层号也不按下标（下标会变）
 * ==============================================*/

// 层号表：数字越大越靠上。空档是留给以后插层的，不要改成 0,1,2,3
var LAYER = {
  bg: 0,      // 底图
  shadow: 10, // 阴影
  board: 20,  // 棋盘
  decor: 30,  // 装饰
  player: 40, // 人物
  fx: 50,     // 特效
  ui: 60,     // 界面（面板、标题、HUD）
  card: 70,   // 商店里的卡位（底座 / 图 / 角标 / 银币 / 价格）：压在界面之上
  log: 100,   // 屏幕日志，永远最上
};

// 排好序的项，从下到上
var items = [];

// 加入一项，插到它该在的位置
// item - { layer: 数字, draw: function (ctx) {} }
function add(item) {
  if (!item || typeof item.draw !== 'function') return;

  // 找到第一个比它靠上的，插在它前面；找不到就放最后
  var at = items.length;
  for (var i = 0; i < items.length; i++) {
    if (item.layer < items[i].layer) {
      at = i;
      break;
    }
  }

  items.splice(at, 0, item);

  return item;
}

// 移除一项。按引用找，找到就抹掉
// item - add 时传进去的那个对象
// 返回 true 删掉了 / false 队列里本来就没有（重复删不报错）
function remove(item) {
  if (!item) return false;

  for (var i = 0; i < items.length; i++) {
    if (items[i] === item) {
      items.splice(i, 1);
      return true;
    }
  }

  return false;
}

// 取排好的列表
// 返回 数组，从下到上。这是内部数组，别在外面改它
function list() {
  return items;
}

// 清空队列，重建场景时用
function clear() {
  items.length = 0;
}

module.exports = {
  LAYER: LAYER,
  add: add,
  remove: remove,
  list: list,
  clear: clear,
};
