'use strict';

/* ==================== 功能 ====================
 * 类型 slot —— 铺一张图：整张图，或者图集里的某一帧。
 *
 * 卡槽、按钮、图标都能用它：形状由盒子算，画什么由数据决定。
 * ==============================================*/

/* ==================== 约定 ====================
 * obj.图  素材名（assets 里的名字），整张图或图集都行
 * obj.帧  给了就从图集里切这一帧；没给 / 写 "-" 就画整张图
 * obj.rect 已经算好的绝对矩形，像素
 * 画在界面层
 * ==============================================*/

module.exports = function (obj, ctx) {
  var asset = ctx.assets[obj.图];

  if (!asset || !asset.img) {
    console.error('[slot] 缺素材：' + obj.图);
    return;
  }

  ctx.queue.add({
    层: ctx.queue.LAYER.ui,

    // 帧在**画的时候**才读：按压换帧那种事由接线去改 obj.帧，这里不判断
    draw: function (c) {
      if (ctx.可见 && !ctx.可见(obj)) return;

      // 战场里的东西跟着棋盘一起缩放；界面不缩
      var inWorld = obj['组'] === '战场';
      var opened = inWorld && ctx.world ? ctx.world.begin(c) : false;

      var frame = String(obj['帧'] === undefined || obj['帧'] === null ? '' : obj['帧']).trim();

      // 写了 帧序列 就按时间轮播（篝火这种序列帧）
      var seq = ctx.anim ? ctx.anim.list(obj['帧序列']) : [];
      if (seq.length) {
        frame = ctx.anim.at(seq, Number(obj['帧速']) || 8, Date.now());
      }

      var has = frame && frame !== '-';
      var deg = Number(obj['旋转']);

      // 没写旋转（或 0）：直接画
      if (!isFinite(deg) || deg === 0) {
        // 给了帧：图 + 图集的帧表；没给：直接画整张图（素材自带 default 帧）
        ctx.drawFrame(
          c,
          has ? { img: asset.img, frames: ctx.frames || {} } : asset,
          has ? frame : 'default',
          obj.rect
        );
        if (inWorld && ctx.world) ctx.world.end(c, opened);
        return;
      }

      // 绕矩形中心转：素材歪了就靠这个摆正（篝火是 spine 导出的，转了 90°）
      c.save();
      c.translate(obj.rect.x + obj.rect.w / 2, obj.rect.y + obj.rect.h / 2);
      c.rotate(deg * Math.PI / 180);
      ctx.drawFrame(
        c,
        has ? { img: asset.img, frames: ctx.frames || {} } : asset,
        has ? frame : 'default',
        { x: -obj.rect.w / 2, y: -obj.rect.h / 2, w: obj.rect.w, h: obj.rect.h }
      );
      c.restore();

      if (inWorld && ctx.world) ctx.world.end(c, opened);
    },
  });
};
