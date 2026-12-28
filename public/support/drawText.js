'use strict';

/* ==================== 功能 ====================
 * 文字出口 —— 文字 + 矩形 + 样式 → 一次 ctx.fillText。
 *
 * 怎么用：drawText.draw(ctx, '商店', { x:157, y:583, w:78, h:38 }, { size: 18, color: '#ffffff' });
 * 约定：全项目只有这里出现 ctx.fillText（屏幕日志自己那段除外）；
 *       文字在矩形里水平垂直居中，矩形和字号都是像素（换算在外面做完）；
 *       不认识"标题""价格"，只管写字。
 * ==============================================*/

// 画一段文字
// ctx   - 2D 上下文
// text  - 文字，字符串
// rect  - 矩形 { x, y, w, h }，像素
// style - { size: 字号像素, color: 颜色 }，都必填
function draw(ctx, text, rect, style) {
  if (!ctx || !rect) return;
  if (!style || !style.size) throw new Error('[drawText] missing size');
  if (!style.color) throw new Error('[drawText] missing color');

  ctx.save();

  ctx.fillStyle = style.color;
  ctx.font = style.size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text), rect.x + rect.w / 2, rect.y + rect.h / 2);

  ctx.restore();
}

module.exports = {
  draw: draw,
};
