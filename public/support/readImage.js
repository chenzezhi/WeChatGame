'use strict';

/* ==================== 功能 ====================
 * 载入一张图片 —— 路径 → 素材。
 *
 * 只负责把图弄到内存里。不管它是背景、人物还是道具。
 * 只认单图：整张图当成唯一的一帧，帧名固定 default。
 * ==============================================*/

/* ==================== 用法 ====================
 * var readImage = require('./readImage.js');
 *
 * readImage.load('public/assets/mapBg/mb1.jpg', function (err, asset) {
 *   if (err) return;
 *
 *   asset.img                → Image
 *   asset.frames.default     → { x: 0, y: 0, w: 640, h: 1136 }
 * });
 * ==============================================*/

/* ==================== 约定 ====================
 * 素材形状：{ img: Image, frames: { 帧名: { x, y, w, h } } }
 * 单图只有一帧，帧名固定 default，矩形是整个图
 * 回调一定在 onload / onerror 之后才调，调用方不用自己等
 * 不管画：这里只产数据
 * ==============================================*/

// 载入一张图片
// path - 包内路径，字符串，例如 'public/assets/mapBg/mb1.jpg'
// cb   - function (err, asset){}，err 为空表示成功
function load(path, cb) {
  var img = wx.createImage();

  // 解码完才算载入完成，这时候才有宽高可用
  img.onload = function () {
    cb(null, {
      img: img,
      frames: {
        default: { x: 0, y: 0, w: img.width, h: img.height },
      },
    });
  };

  // 路径写错、文件不在分包里，都会走这里
  img.onerror = function () {
    console.error('[image] 失败 ' + path);
    cb(new Error('图片加载失败：' + path));
  };

  img.src = path;
}

module.exports = {
  load: load,
};
