'use strict';

/* ==================== 功能 ====================
 * 比例 → 像素 —— 数据里的屏幕比例，换成画图用的像素矩形。
 *
 * 怎么用：public/boot/6/3/createObjects.js 里 require 一次。
 * 约定：换算一律走 ratioToPx（后缀 h 相对屏高）；位置按轴（x→宽、y→高）；
 *       图的比例取帧的尺寸（没有帧表才用整图）；
 *       两级取整：先取整逻辑像素，再把四条边吸到设备像素上。
 * ==============================================*/

var screen = require('../../2/setCoordinateBase.js');
var ratioToPx = require('../../../support/ratioToPx.js');

// 一帧的原始尺寸：有帧表就用那一帧的，没有就用整图
// asset - { img, frames }；frameName - 帧名（可省，默认 default）
function frameSize(asset, frameName) {
  var f = asset.frames && asset.frames[frameName || 'default'];
  if (f) return { w: f.w, h: f.h };

  return { w: asset.img.width, h: asset.img.height };
}

// 位置：x / y 加上偏移 dx / dy（都是比例，同一个轴相加）
// row - 数据行；dx / dy 可不写
function leftOf(row) {
  var dx = row.dx === undefined ? 0 : ratioToPx.px(row.dx, 'x');
  return ratioToPx.px(row.x, 'x') + dx;
}

function topOf(row) {
  var dy = row.dy === undefined ? 0 : ratioToPx.px(row.dy, 'y');
  return ratioToPx.px(row.y, 'y') + dy;
}

// 区域：数据里的比例 → 像素矩形
// row - 数据行，必须有 x / y / w / h
function areaOf(row) {
  return {
    x: Math.round(leftOf(row)),
    y: Math.round(topOf(row)),
    w: Math.round(ratioToPx.px(row.w, 'x')),
    h: Math.round(ratioToPx.px(row.h, 'y')),
  };
}

// 图片缩放后的尺寸（像素）
// row - 数据行，imgW / imgH 可带 h / w 后缀；两边都不写就用帧的原尺寸
// asset / frameName - 拿这一帧的原始尺寸补没写的那一边
function imageSize(row, asset, frameName) {
  var f = frameSize(asset, frameName);
  var hasW = row.imgW !== undefined && row.imgW !== '';
  var hasH = row.imgH !== undefined && row.imgH !== '';

  if (!hasW && !hasH) return { w: f.w, h: f.h };

  var w = hasW ? ratioToPx.px(row.imgW, 'x') : NaN;
  var h = hasH ? ratioToPx.px(row.imgH, 'y') : NaN;

  if (isNaN(w)) w = h * f.w / f.h;
  if (isNaN(h)) h = w * f.h / f.w;

  return { w: Math.round(w), h: Math.round(h) };
}

// 单个图的矩形：x / y 必写，w / h 写一个就够，另一个按帧的比例补
// row - 数据行；asset / frameName - 同上
function singleRect(row, asset, frameName) {
  var f = frameSize(asset, frameName);
  var hasW = row.w !== undefined && row.w !== '';
  var hasH = row.h !== undefined && row.h !== '';

  if (!hasW && !hasH) throw new Error('[scene] ' + row.name + ' missing w / h');

  var w = hasW ? ratioToPx.px(row.w, 'x') : NaN;
  var h = hasH ? ratioToPx.px(row.h, 'y') : NaN;

  if (isNaN(w)) w = h * f.w / f.h;
  if (isNaN(h)) h = w * f.h / f.w;

  return {
    x: Math.round(leftOf(row)),
    y: Math.round(topOf(row)),
    w: Math.round(w),
    h: Math.round(h),
  };
}

// 文字行的矩形：x / y / w 必写，h 不写就按字号（高 = 字号）
// row - 数据行
function textRect(row) {
  if (row.w === undefined || row.w === '') throw new Error('[scene] ' + row.name + ' missing w');

  var h = row.h !== undefined && row.h !== '' ? ratioToPx.px(row.h, 'y') : fontSize(row);

  return {
    x: Math.round(leftOf(row)),
    y: Math.round(topOf(row)),
    w: Math.round(ratioToPx.px(row.w, 'x')),
    h: Math.round(h),
  };
}

// 字号：数据里的比例（默认屏宽，可带 h 后缀）→ 像素
// row - 数据行，必须有 size；缺了报错，不猜
function fontSize(row) {
  if (row.size === undefined || row.size === '') throw new Error('[scene] ' + row.name + ' missing size');
  return Math.round(ratioToPx.px(row.size, 'x'));
}

// 矩形四条边吸到物理像素上
// rect - 像素矩形；返回吸过的矩形
function snap(rect) {
  var d = screen.dpr;
  var x1 = Math.round(rect.x * d);
  var y1 = Math.round(rect.y * d);
  var x2 = Math.round((rect.x + rect.w) * d);
  var y2 = Math.round((rect.y + rect.h) * d);

  return { x: x1 / d, y: y1 / d, w: (x2 - x1) / d, h: (y2 - y1) / d };
}

module.exports = {
  leftOf: leftOf,
  topOf: topOf,
  areaOf: areaOf,
  textRect: textRect,
  imageSize: imageSize,
  singleRect: singleRect,
  fontSize: fontSize,
  snap: snap,
};
