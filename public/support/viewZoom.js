'use strict';

/* ==================== 功能 ====================
 * 缩放 —— 记一个倍数，画"战场"的时候用它（绕屏幕中心缩）。
 *
 * 怎么用：viewZoom.set(0.8);  viewZoom.get();  viewZoom.reset();
 * 约定：只管一个数，不认识棋盘/怪物/商店；谁负责用它由上层决定。
 * ==============================================*/

var k = 1;   // 当前倍数，1 = 原样

function get() { return k; }
function set(v) { k = v > 0 ? v : 1; }
function reset() { k = 1; }

module.exports = {
  get: get,
  set: set,
  reset: reset,
};
