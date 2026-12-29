'use strict';

/* ==================== 功能 ====================
 * 贴图出口 —— 把"图 + 矩形 + 帧名 + 变换"翻成一次引擎调用。
 *
 * 全项目只有这里出现 ctx.drawImage。上层永远只给矩形，不给源坐标。
 * ==============================================*/

/* ==================== 用法 ====================
 * var drawFrame = require('./drawFrame.js').drawFrame;
 *
 * 整张图
 *     drawFrame(ctx, assets.bg, 'default', { x:0, y:0, w:412, h:915 });
 *
 * 图集里的一帧
 *     drawFrame(ctx, assets.map, 'gridBg1', { x:82, y:457, w:288, h:206 });
 *
 * 带变换（旋转角度用度，镜像用 true）
 *     drawFrame(ctx, assets.map, 'brn_refresh', rect,
 *               { rotate: -90, flipX: false, scale: 1 });
 *
 * asset 形状：{ img, frames }
 *     img     图对象
 *     frames  帧表 { 帧名: { x, y, w, h, rotated } }，整图素材自带 default 一帧
 * ==============================================*/

/* ==================== 约定 ====================
 * 帧名取不到就不画（不退回别的帧，不画占位）—— 缺帧是数据的问题
 * 引擎的源矩形 / 目标矩形 / save / restore 全在这一层，外面见不到
 * 没有变换就直接画，不进变换分支（少两次 save/restore）
 * 旋转绕目标矩形中心转；角度是度数，正数顺时针
 * ==============================================*/

// 把"图 + 帧名"落成源矩形
// asset     - { img, frames }
// frameName - 帧名；'default' 是整图那一帧
// 返回 { source: {x,y,w,h}, rotated } ；取不到返回 null
function sourceOf(asset, frameName) {
  // 没有图就没有一切
  if (!asset || !asset.img) return null;

  // 没有帧表：只可能是整图素材，直接拿图
  if (!asset.frames) return { source: null, rotated: false };

  var frame = asset.frames[frameName];

  // 帧名不存在：不猜、不退回 default
  if (!frame) return null;

  return {
    source: { x: frame.x, y: frame.y, w: frame.w, h: frame.h },
    rotated: !!frame.rotated,
  };
}

// 画一帧
// ctx       - 2D 上下文，已按 dpr 变换过
// asset     - { img, frames }
// frameName - 帧名
// rect      - 目标矩形 { x, y, w, h }，像素
// transform - 可选 { rotate: 度数, flipX, flipY, scale }
function drawFrame(ctx, asset, frameName, rect, transform) {
  // 缺参数就什么都不做：不做默认值猜测
  if (!ctx || !asset || !rect) return;

  var found = sourceOf(asset, frameName);
  if (!found) {
    console.error('[drawFrame] 取不到帧：' + frameName);
    return;
  }

  var source = found.source;
  var image = asset.img;

  // 帧本身是"转着存的"：源矩形横竖反着取，再转回来
  var rotatedFrame = found.rotated;

  // 没有变换、也不是旋转帧：最少的一条路，直接一次 drawImage
  if (!transform && !rotatedFrame) {
    drawPlain(ctx, image, source, rect);
    return;
  }

  // 有变换：进变换分支
  drawTransformed(ctx, image, source, rect, transform, rotatedFrame);
}

// 直画：源矩形为 null 时就是整图
// ctx    - 2D 上下文
// image  - 图对象
// source - 源矩形或 null
// rect   - 目标矩形
function drawPlain(ctx, image, source, rect) {
  if (!source) {
    ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
    return;
  }

  ctx.drawImage(
    image,
    source.x, source.y, source.w, source.h,
    rect.x, rect.y, rect.w, rect.h
  );
}

// 带变换的画法：绕目标中心，先转/翻/缩，再画
// ctx       - 2D 上下文
// image     - 图对象
// source    - 源矩形或 null
// rect      - 目标矩形
// transform - 变换参数，可为 undefined
// rotatedFrame - 帧本身是否旋转存储
function drawTransformed(ctx, image, source, rect, transform, rotatedFrame) {
  var angle = 0;            // 弧度
  var flipX = false;
  var flipY = false;
  var scale = 1;
  var safe = transform || {};

  // 角度：度 → 弧度
  if (safe.rotate) angle = safe.rotate * Math.PI / 180;

  // 帧本身被转过 90°：再补一个 -90° 把它转回来
  if (rotatedFrame) angle += -Math.PI / 2;

  if (safe.flipX) flipX = true;
  if (safe.flipY) flipY = true;
  if (safe.scale > 0) scale = safe.scale;

  var centerX = rect.x + rect.w / 2;
  var centerY = rect.y + rect.h / 2;

  ctx.save();

  // 移到目标中心：后面所有变换都绕这里
  ctx.translate(centerX, centerY);

  // 旋转
  if (angle) ctx.rotate(angle);

  // 镜像 + 缩放
  ctx.scale(flipX ? -scale : scale, flipY ? -scale : scale);

  // 在"以中心为原点"的坐标里画：局部宽高对调的情况由旋转帧处理
  if (rotatedFrame) {
    // 源在图上也是横着存的：源矩形的宽高对调着取（不然会切到旁边的像素）
    var src = source ? { x: source.x, y: source.y, w: source.h, h: source.w } : null;

    // 目标也用对调的宽高，配合上面的 -90°，摆出来才是正的
    drawPlain(ctx, image, src, {
      x: -rect.h / 2,
      y: -rect.w / 2,
      w: rect.h,
      h: rect.w,
    });
  } else {
    drawPlain(ctx, image, source, {
      x: -rect.w / 2,
      y: -rect.h / 2,
      w: rect.w,
      h: rect.h,
    });
  }

  ctx.restore();
}

module.exports = {
  drawFrame: drawFrame,
};
