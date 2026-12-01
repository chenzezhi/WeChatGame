'use strict';

/* ==================== 功能 ====================
 * 画一帧 —— 从素材里取出指定帧，画到目标矩形。
 *
 * 合图裁切和单图直贴的区别在这里吃掉，调用方看不出差别。
 * 以后要加旋转、镜像、九宫格，也只改这个文件。
 * ==============================================*/

/* ==================== 用法 ====================
 * var drawFrame = require('./drawFrame.js');
 *
 * 整张图铺满屏幕
 *     drawFrame(ctx, assets.bg, 'default', { x: 0, y: 0, w: 375, h: 667 });
 *
 * 合图里某一帧（现在还没有合图，写法一样）
 *     drawFrame(ctx, assets.map, '草地', { x: 10, y: 10, w: 50, h: 50 });
 * ==============================================*/

/* ==================== 约定 ====================
 * 素材形状：{ img: Image, frames: { 帧名: { x, y, w, h } } }
 * 帧名取不到时退回 default；两个都没有就什么都不画
 * 目标矩形用逻辑像素（ctx 已经按 dpr 变换过）
 * 不判断层号、不管清屏，那些是别人的事
 * ==============================================*/

// 画一帧
// ctx       - 2D 上下文，已按 dpr 变换
// asset     - 素材，{ img, frames }
// frameName - 帧名，字符串；取不到就用 default
// dest      - 目标矩形 { x, y, w, h }，逻辑像素
function drawFrame(ctx, asset, frameName, dest) {
  if (!ctx || !asset || !asset.img || !asset.frames || !dest) return;

  // 帧名找不到就退回 default；default 也没有就放弃这一帧
  var f = asset.frames[frameName] || asset.frames.default;
  if (!f) return;

  // 旋转存进去的帧：按矩形直接裁会画成乱的
  // 暂时不支持还原旋转，报警并跳过，别让人对着乱图猜
  if (f.rotated) {
    console.error('[drawFrame] 帧「' + frameName + '」是旋转存的，暂不支持，换一个帧');
    return;
  }

  ctx.drawImage(asset.img, f.x, f.y, f.w, f.h, dest.x, dest.y, dest.w, dest.h);
}

module.exports = {
  drawFrame: drawFrame,
};
