'use strict';

/* ==================== 功能 ====================
 * 第 2 步 统一坐标的单位和原点 —— 全项目只用一套坐标口径。
 *
 * 单位用比例（0~1），原点在左上角，尺寸以屏幕短边为基准。
 * 物理像素只出现在这一步，业务代码永远见不到。
 * ==============================================*/

var info = wx.getSystemInfoSync();

var screenW = info.windowWidth;          // 屏幕逻辑宽，单位 px
var screenH = info.windowHeight;         // 屏幕逻辑高，单位 px
var dpr = info.pixelRatio || 1;          // 设备像素比：物理 = 逻辑 × dpr
var canvasW = Math.floor(screenW * dpr); // 画布物理宽，单位 px
var canvasH = Math.floor(screenH * dpr); // 画布物理高，单位 px
var base = Math.min(screenW, screenH);   // 尺寸基准：短边，保证不变形

// 位置比例换成逻辑像素
// ratio - 0~1，相对屏幕宽或高
// axis  - 'x' 用宽（默认），'y' 用高
function px(ratio, axis) {
  return ratio * (axis === 'y' ? screenH : screenW);
}

// 尺寸比例换成逻辑像素
// rw - 0~1，相对短边
// rh - 可选；不传就等比，宽高都等于 rw × 短边
function size(rw, rh) {
  if (rh === undefined) return rw * base;
  return { w: rw * base, h: rh * base };
}

// 图片铺满目标框需要的缩放倍数
// 取两个方向里较大的那个 = 短边铺满、长边裁掉
// imgW, imgH - 原图尺寸，单位 px
// w, h       - 目标框尺寸，单位 px
function cover(imgW, imgH, w, h) {
  return Math.max(w / imgW, h / imgH);
}

module.exports = {
  screenW: screenW, screenH: screenH, dpr: dpr,
  canvasW: canvasW, canvasH: canvasH, base: base,
  px: px, size: size, cover: cover,
};
