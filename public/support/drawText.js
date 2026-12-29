'use strict';

/* ==================== 功能 ====================
 * 文字出口 —— 文字 + 左上角 + 样式 → 一次 ctx.fillText。
 *
 * 怎么用：drawText.draw(ctx, '商店', { x: 157, y: 583 }, { size: 18, color: '#ffffff' });
 * 约定：全项目只有这里出现 ctx.fillText（屏幕日志自己那段除外）；
 *       x / y 是文字左上角（和图片同一个口径），字号和坐标都是像素（换算在外面做完）；
 *       不认识"标题""价格"，只管写字。
 * ==============================================*/

// 画一段文字
// ctx   - 2D 上下文
// text  - 文字，字符串
// point - 左上角 { x, y }，像素
// style - { size: 字号像素, color: 颜色 }，都必填
function draw(ctx, text, point, style) {
  if (!ctx || !point) return;
  if (!style || !style.size) throw new Error('[drawText] missing size');
  if (!style.color) throw new Error('[drawText] missing color');

  ctx.save();

  ctx.fillStyle = style.color;
  ctx.font = style.size + 'px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(String(text), point.x, point.y);

  ctx.restore();
}

module.exports = {
  draw: draw,
};
