'use strict';

/* ==================== 功能 ====================
 * 类型 slot —— 卡槽：从图集里取一帧，铺满自己算出来的矩形。
 *
 * 和 shop 的区别只有一个：素材来自"图 + 帧"，不是整张图。
 * ==============================================*/

/* ==================== 约定 ====================
 * obj.图  图集素材名（assets 里的名字）
 * obj.帧  帧名；留空就用 default
 * obj.rect 已经算好的绝对矩形，像素
 * 画在界面层
 * ==============================================*/

module.exports = function (obj, ctx) {
  var asset = ctx.assets[obj.图];

  if (!asset || !asset.img) {
    console.error('[slot] 缺素材：' + obj.图);
    return;
  }

  // 图集素材：同一个 img，帧表来自 data.frames
  var framed = { img: asset.img, frames: ctx.frames || {} };
  var frame = obj.帧 || 'default';

  ctx.queue.add({
    层: ctx.queue.LAYER.ui,
    draw: function (c) {
      ctx.drawFrame(c, framed, frame, obj.rect);
    },
  });
};
