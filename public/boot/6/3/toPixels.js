'use strict';

/* ==================== 功能 ====================
 * 比例 → 像素 —— 数据里的屏幕比例，换成画图用的像素矩形。
 *
 * 怎么用：public/boot/6/3/createObjects.js 里 require 一次。
 * 约定：换算一律走 ratioToPx（后缀 h 相对屏高）；位置按轴（x→宽、y→高）；
 *       两级取整：先取整逻辑像素，再把四条边吸到设备像素上。
 * ==============================================*/

var screen = require('../../2/setCoordinateBase.js');
var ratioToPx = require('../../../support/ratioToPx.js');

// 区域：数据里的比例 → 像素矩形
// row - 数据行，必须有 x / y / w / h
function areaOf(row) {
  return {
    x: Math.round(ratioToPx.px(row.x, 'x')),
    y: Math.round(ratioToPx.px(row.y, 'y')),
    w: Math.round(ratioToPx.px(row.w, 'x')),
    h: Math.round(ratioToPx.px(row.h, 'y')),
  };
}

// 图片缩放后的尺寸（像素）
// row - 数据行，imgW / imgH 可带 h / w 后缀；两边都不写就用原图像素
// img - 原图，拿原始宽高补没写的那一边
function imageSize(row, img) {
  var hasW = row.imgW !== undefined && row.imgW !== '';
  var hasH = row.imgH !== undefined && row.imgH !== '';

  if (!hasW && !hasH) return { w: img.width, h: img.height };

  var w = hasW ? ratioToPx.px(row.imgW, 'x') : NaN;
  var h = hasH ? ratioToPx.px(row.imgH, 'y') : NaN;

  if (isNaN(w)) w = h * img.width / img.height;
  if (isNaN(h)) h = w * img.height / img.width;

  return { w: Math.round(w), h: Math.round(h) };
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
  areaOf: areaOf,
  imageSize: imageSize,
  fontSize: fontSize,
  snap: snap,
};
