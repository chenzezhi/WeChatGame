'use strict';

/* ==================== 功能 ====================
 * 触摸翻译层 —— 把平台原始触点，变成"比例坐标 + 阶段"。
 *
 * 全项目只有这一页能出现 wx 的触摸 API（onTouchStart 之类）。
 * 上面几层只认 { x, y, 阶段 }，换平台只改这一页。
 * ==============================================*/

/* ==================== 用法 ====================
 * var touch = require('./touch.js');
 *
 * touch.bind({ w: 屏幕逻辑宽, h: 屏幕逻辑高 }, function (t) {
 *     t.x / t.y   0~1 比例，和绘制同一把尺子
 *     t.阶段      '按下' / '拖动' / '抬起' / '取消'
 *     t.拖动过    这次手势有没有超过拖动阈值（判断点击用）
 * });
 * ==============================================*/

/* ==================== 约定 ====================
 * 只翻译，不判断点到谁（那是 hitTest 的事），更不认识业务
 * 坐标一律 0~1 比例：clientX 是逻辑像素，除以逻辑宽高就是比例
 * 拖动阈值 0.02（比例）：位移不到阈值不算拖动，手抖不会把点击变成拖动
 * 只认第一根手指：多指手势以后再扩，不动上面的层
 * 平台没有 onTouchCancel 就不绑，不报错
 * ==============================================*/

var DRAG = 0.02;   // 拖动阈值，比例

// 取第一个触点 → 比例坐标
// e - 平台给的触摸事件
// 返回 { x, y }；拿不到就返回 null
function pointOf(e) {
  if (!e) return null;

  var t = (e.touches && e.touches[0]) ||
          (e.changedTouches && e.changedTouches[0]) || null;
  if (!t) return null;

  var x = Number(t.clientX);
  var y = Number(t.clientY);
  if (!isFinite(x) || !isFinite(y)) return null;

  return { clientX: x, clientY: y };
}

// 绑定触摸，每次有动作就回调
// size    - { w, h } 屏幕逻辑宽高，比例靠它算
// onTouch - function (t) {}，t = { x, y, 阶段, 拖动过 }
function bind(size, onTouch) {
  if (typeof onTouch !== 'function') return;

  var w = (size && size.w > 0) ? size.w : 1;
  var h = (size && size.h > 0) ? size.h : 1;

  var start = null;    // 按下的位置 { x, y }，抬起后清空
  var dragged = false; // 这次手势有没有拖动过

  // 原始触点 → 比例坐标
  function point(e) {
    var p = pointOf(e);
    if (!p) return null;
    return { x: p.clientX / w, y: p.clientY / h };
  }

  // 往外报一次，形状固定
  function report(stage, p) {
    onTouch({ x: p.x, y: p.y, 阶段: stage, 拖动过: dragged });
  }

  wx.onTouchStart(function (e) {
    var p = point(e);
    if (!p) return;

    start = p;
    dragged = false;
    report('按下', p);
  });

  wx.onTouchMove(function (e) {
    if (!start) return;

    var p = point(e);
    if (!p) return;

    // 还没到阈值：手抖，不报拖动（否则点击会被误判成拖动）
    if (!dragged) {
      var dx = p.x - start.x;
      var dy = p.y - start.y;
      if (Math.sqrt(dx * dx + dy * dy) < DRAG) return;
      dragged = true;
    }

    report('拖动', p);
  });

  wx.onTouchEnd(function (e) {
    if (!start) return;

    var p = point(e) || start;
    start = null;
    report('抬起', p);
  });

  if (wx.onTouchCancel) {
    wx.onTouchCancel(function (e) {
      if (!start) return;

      var p = point(e) || start;
      start = null;
      report('取消', p);
    });
  }
}

module.exports = {
  bind: bind,
  DRAG: DRAG,
};
