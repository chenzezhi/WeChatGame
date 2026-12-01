'use strict';

/* ==================== 功能 ====================
 * 类型 shop —— 商店盒子：把一张图铺满自己算出来的矩形。
 *
 * 不 import 任何东西：要用的工具都从 ctx 拿（由上层注入）。
 * ==============================================*/

/* ==================== 约定 ====================
 * obj.图   素材名，必须在 assets 里存在
 * obj.rect 已经算好的绝对矩形，像素
 * 画在哪一层由本文件决定：界面层
 * ==============================================*/

module.exports = function (obj, ctx) {
  var asset = ctx.assets[obj.图];

  // 没有素材就安静跳过，别让整块界面挂掉
  if (!asset || !asset.img) {
    console.error('[shop] 缺素材：' + obj.图);
    return;
  }

  // 打点：算出来的矩形和真正画的矩形，两边各报一次
  console.log('[shop] 画 ' + Math.round(obj.rect.x) + ',' + Math.round(obj.rect.y) +
    ' ' + Math.round(obj.rect.w) + 'x' + Math.round(obj.rect.h));

  ctx.queue.add({
    层: ctx.queue.LAYER.ui,
    draw: function (c) {
      if (ctx.可见 && !ctx.可见(obj)) return;
      ctx.drawFrame(c, asset, 'default', obj.rect);
    },
  });
};
