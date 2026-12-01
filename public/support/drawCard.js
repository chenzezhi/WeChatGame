'use strict';

/* ==================== 功能 ====================
 * 画一张卡牌 —— 底座 + 图标 + 等级角标 + 价格。
 *
 * 卡牌是一坨表现，不是盒子：位置和大小由外面给，里面按比例分。
 * 只有这一份画法：静态数据（kinds/card）和运行时刷新的卡（6/6）都用它。
 * ==============================================*/

/* ==================== 用法 ====================
 * var drawCard = require('./drawCard.js').drawCard;
 *
 * drawCard(c, ctx, card, rect);
 *
 *     ctx  = { assets, frames, drawFrame }     和 kinds 拿到的那个一样
 *     card = { 图, 底座, 图标, 角标, 价格图, 等级, 价格 }
 *     rect = { x, y, w, h }，逻辑像素
 * ==============================================*/

/* ==================== 约定 ====================
 * 底座铺满整张卡；图标等比缩在中间偏上（拉满会变形）；角标在左上；价格在底部
 * 图集帧写 '-' / 空 = 画整张图（散图像银币那种）
 * 缺素材就只跳过那一个部件，不整张不画
 * 字号跟卡高走，卡变大字自动变大，不加字段
 * ==============================================*/

var ICON_W = 0.62;      // 图标占卡宽的比例
var ICON_TOP = 0.12;    // 图标顶边，占卡高的比例
var ICON_H = 0.50;      // 图标最多占多高
var BADGE_W = 0.26;     // 角标宽（占卡宽）
var PRICE_H = 0.14;     // 价格行高度（占卡高）
var PRICE_X = 0.18;     // 价格行左边距（占卡宽）

// 取一个数据字段，空和 "-" 都算没写
function textOf(v) {
  var s = String(v === undefined || v === null ? '' : v).trim();
  return s === '-' ? '' : s;
}

// 按素材名 + 帧名画一块
// 帧名为空或图集里没有 → 退回整张图（散图就是只有 default 一帧）
function paint(c, ctx, assetName, frameName, rect) {
  var asset = ctx.assets ? ctx.assets[assetName] : null;
  if (!asset || !asset.img) return;

  var frames = ctx.frames || {};
  var name = textOf(frameName);

  if (name && frames[name]) {
    ctx.drawFrame(c, { img: asset.img, frames: frames }, name, rect);
  } else {
    ctx.drawFrame(c, asset, 'default', rect);
  }
}

// 等比放进一个框，水平居中
// f   - 帧 { w, h }
// box - 可用区域
function fitInto(f, box) {
  var r = f.w / f.h;
  var w = box.w;
  var h = w / r;

  if (h > box.h) {
    h = box.h;
    w = h * r;
  }

  return { x: box.x + (box.w - w) / 2, y: box.y, w: w, h: h };
}

// 画一张卡
function drawCard(c, ctx, card, rect) {
  if (!c || !ctx || !card || !rect) return;

  var atlas = card['图'] || '道具';
  var frames = ctx.frames || {};

  // 1 底座：铺满整张卡（底座是方图，卡也是方的，不会变形）
  paint(c, ctx, atlas, card['底座'], rect);

  // 2 图标：等比，居中偏上
  var iconFrame = frames[card['图标']];

  if (iconFrame && iconFrame.w > 0 && iconFrame.h > 0) {
    paint(c, ctx, atlas, card['图标'], fitInto(iconFrame, {
      x: rect.x + rect.w * (1 - ICON_W) / 2,
      y: rect.y + rect.h * ICON_TOP,
      w: rect.w * ICON_W,
      h: rect.h * ICON_H,
    }));
  }

  // 3 等级角标：左上角
  var badge = textOf(card['角标']);

  if (badge) {
    var bs = rect.w * BADGE_W;
    paint(c, ctx, atlas, badge, {
      x: rect.x + rect.w * 0.03,
      y: rect.y + rect.h * 0.03,
      w: bs,
      h: bs,
    });
  }

  // 4 价格：银币图标 + 数字
  var price = Number(card['价格']);
  if (!isFinite(price) || price <= 0) return;

  // 画在卡牌**外边**的下面：从卡底再往下让一点，不占卡自己的格子
  var ph = rect.h * PRICE_H;
  var rowY = rect.y + rect.h + rect.h * 0.06;   // 卡位外面下方，留一点缝
  var iconX = rect.x + rect.w * PRICE_X;

  paint(c, ctx, card['价格图'] || '银币', '-', {
    x: iconX,
    y: rowY,
    w: ph,
    h: ph,
  });

  c.save();
  c.font = 'bold ' + Math.round(ph * 0.95) + 'px sans-serif';
  c.fillStyle = '#ffffff';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(String(Math.round(price)), iconX + ph * 1.15, rowY + ph / 2);
  c.restore();
}

module.exports = {
  drawCard: drawCard,
};
