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
 * 素材形状：{ img: Image, frames: { 帧名: { x, y, w, h, rotated } } }
 * 帧名取不到时退回 default；两个都没有就什么都不画
 * 目标矩形用逻辑像素（ctx 已经按 dpr 变换过）
 * 旋转帧在源区域里横竖是反的：图集给的 w/h 是逻辑尺寸，图上占的是 h 宽 w 高
 * 旋转只在这里转回来，上层看不见（数据里也不用管）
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

  // 旋转着存的帧：源区域横竖反着取，再转回来画
  if (f.rotated) {
    drawRotated(ctx, asset.img, f, dest);
    return;
  }

  ctx.drawImage(asset.img, f.x, f.y, f.w, f.h, dest.x, dest.y, dest.w, dest.h);
}

// 画"旋转着存"的帧 —— 图集为了省地方，把这张图转了 90° 才摆进去
// ctx  - 2D 上下文
// img  - 图集大图
// f    - 帧 { x, y, w, h, rotated }，w/h 是逻辑尺寸
// dest - 目标矩形，逻辑像素
function drawRotated(ctx, img, f, dest) {
  ctx.save();

  // 绕目标中心转：转完再画，画出来的就是正的
  ctx.translate(dest.x + dest.w / 2, dest.y + dest.h / 2);

  // 存的时候是顺时针转的，逆时针转回来（画布的 y 朝下，负角 = 逆时针）
  ctx.rotate(-Math.PI / 2);

  // 源区域横竖反着取；转过来之后，局部的宽对应屏幕的高，所以目标宽高也要反着给
  ctx.drawImage(
    img,
    f.x, f.y, f.h, f.w,                        // 源：宽高对调
    -dest.h / 2, -dest.w / 2, dest.h, dest.w   // 目标：以中心为原点，宽高对调
  );

  ctx.restore();
}

module.exports = {
  drawFrame: drawFrame,
};
