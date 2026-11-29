'use strict';

/* ==================== 功能 ====================
 * 篝火配置 —— 只放数据和比例
 *
 * 现在用的是「一列八行」的火精灵图（纯火焰，没有底座）。
 * 所有坐标都是「相对整张图宽高的比例」，不用关心图片真实像素。
 * ==============================================*/

/* ==================== 用法 ====================
 * const FIRE = require('../config/fire.js');
 * Fire.load(FIRE);
 * Fire.draw(ctx, cx, cy, size, timeMs);
 * ==============================================*/

module.exports = {
  // 精灵图路径
  file: 'src/assets/火精灵图.png',

  /* ★ 调试开关
   * true  = 全屏铺开精灵图 + 画出所有切割框，检查切得准不准
   * false = 正常画篝火
   */
  preview: false,

  // 火焰帧网格（一列八行，均匀排布）
  grid: {
    x: 0.0,        // 第一帧左上角 x
    y: 0.0,        // 第一帧左上角 y
    cellW: 1.0,    // 一列：占满整张图宽
    cellH: 0.125,  // 八行：1/8 图高
    cols: 1,
    rows: 8,
    frameMs: 90,   // 每帧停留多久，单位毫秒
  },

  // 是否画底座（石圈 / 柴火 / 光晕）。一列八行那张图没有底座，所以关掉
  /* 图片本身是向右旋转 90° 的，画的时候要转回来
   * -90 = 逆时针 90°（摆正）；0 = 不转
   */
  rotateDeg: -90,

  useBase: false,

  // 底座部件（比例，相对整张图）。useBase 为 false 时不用
  parts: {
    glow: { x: 0.795, y: 0.03, w: 0.115, h: 0.155 },
    stone: { x: 0.795, y: 0.185, w: 0.19, h: 0.19 },
    log: { x: 0.80, y: 0.50, w: 0.185, h: 0.20 },
  },

  /* 各部件的位置与大小（都相对篝火整体 size）
   * scale   - 缩放倍数
   * offsetX - 横向偏移，正数往右（0.05 ≈ 右移 5%）
   * offsetY - 纵向偏移，正数往下
   */
  layout: {
    stone: { scale: 1.05, offsetX: 0, offsetY: 0.2 },
    log: { scale: 1.0, offsetX: 0, offsetY: 0.12 },
    glow: { scale: 1.6, offsetX: 0, offsetY: -0.08, pulse: 0.08, pulseMs: 520 },
    flame: { scale: 1.05, offsetX: -0.2, offsetY: -0.2 },
  },
};
