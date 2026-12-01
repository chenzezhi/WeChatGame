'use strict';

/* ==================== 功能 ====================
 * 类型 text —— 把一个对象的 文字 字段画在它的矩形正中间。
 *
 * 不是独立控件：任何对象写了 文字 都能叠一层，位置跟着那个对象的盒子走。
 * ==============================================*/

/* ==================== 约定 ====================
 * 文字为空或 "-"：什么都不画
 * 字号 = 矩形高度的 0.6，最小 12px：盒子变大字自动变大，不用加字段
 * 颜色先写死白色；要改再加一列
 * 画在界面层，插在盒子后面 → 自然盖在盒子上面
 * ==============================================*/

var MIN_SIZE = 12;      // 字号下限，单位逻辑像素
var COLOR = '#ffffff';  // 文字颜色
var RATIO = 0.6;        // 字号占矩形高度的比例

module.exports = function (obj, ctx) {
  // 先看一眼：开局就没文字的，不占一个队列项
  if (!obj.文字 || obj.文字 === '-') return;
  if (!obj.rect) return;

  ctx.queue.add({
    层: ctx.queue.LAYER.ui,

    // 文字在画的时候才读：银币余额这种每帧都可能变，接线改 obj.文字 就行
    draw: function (c) {
      if (ctx.可见 && !ctx.可见(obj)) return;

      var text = String(obj.文字 === undefined || obj.文字 === null ? '' : obj.文字);
      if (!text || text === '-') return;

      var size = Math.max(MIN_SIZE, Math.round(obj.rect.h * RATIO));

      c.save();
      c.font = 'bold ' + size + 'px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = COLOR;
      c.fillText(text, obj.rect.x + obj.rect.w / 2, obj.rect.y + obj.rect.h / 2);
      c.restore();
    },
  });
};
