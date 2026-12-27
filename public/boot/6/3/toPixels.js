'use strict';

/* ==================== 功能 ====================
 * 比例 → 像素 —— 数据里的屏幕比例，换成画图用的像素矩形。
 *
 * 怎么用：public/boot/6/3/createObjects.js 里 require 一次。
 * 约定：两级取整：先取整逻辑像素，再把四条边吸到设备像素上；
 *       dpr 不是整数时只取整逻辑像素会落在半物理像素上，格子之间露缝。
 * ==============================================*/

var screen = require('../../2/setCoordinateBase.js');

// 区域：数据里的比例 → 像素矩形
// row - 数据行，必须有 x / y / w / h
function areaOf(row) {
  return {
    x: Math.round(row.x * screen.screenW),
    y: Math.round(row.y * screen.screenH),
    w: Math.round(row.w * screen.screenW),
    h: Math.round(row.h * screen.screenH),
  };
}

// 图片缩放后的尺寸（像素）
// row - 数据行，imgW 对屏宽、imgH 对屏高；两边都不写就用原图像素
// img - 原图，拿原始宽高补没写的那一边
function imageSize(row, img) {
  var w = row.imgW ? row.imgW * screen.screenW : NaN;
  var h = row.imgH ? row.imgH * screen.screenH : NaN;

  if (isNaN(w) && isNaN(h)) return { w: img.width, h: img.height };
  if (isNaN(w)) w = h * img.width / img.height;
  if (isNaN(h)) h = w * img.height / img.width;

  return { w: Math.round(w), h: Math.round(h) };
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
  snap: snap,
};
