'use strict';

/* ==================== 功能 ====================
 * 第 6 步 场景（新版）—— 读 dev 数据，用新工具算矩形，报名进队列。
 *
 * 只做三件事：读数据 → 算矩形 → 报名；画由渲染队列那一层负责。
 * 数据来源换成 dev/data.js：旧项目的 config/objects 一行都不读。
 * ==============================================*/

/* ==================== 约定 ====================
 * 等第 5 步 mark('files') 再动手：分包没下来，图读不到
 * 图加载完再 mark('scene')，主循环靠它启动
 * 只写宽时，高按帧比例补（第 4 层会移进 place）
 * ==============================================*/

var watch = require('../boot/readyWatch.js');
var runtime = require('../support/runtime.js');
var queue = require('../support/renderQueue.js');
var drawFrame = require('../support/drawFrame.js').drawFrame;
var screen = require('../boot/2/setCoordinateBase.js');
var devData = require('../../dev/data.js');

// 比例 → 像素
// ratio    - 0~1
// axisIsY  - true 表示按屏幕高算
function toPixel(ratio, axisIsY) {
  return ratio * (axisIsY ? screen.screenH : screen.screenW);
}

// 只写宽时，按帧比例补高
// item    - 数据项
// widthPx - 已算好的像素宽
function heightOf(item, widthPx) {
  if (item.高 !== undefined) return toPixel(item.高, true);

  var frame = devData.帧[item.帧];
  if (!frame || !(frame.w > 0)) return widthPx;

  return widthPx * (frame.h / frame.w);
}

// 一个数据项需要的像素矩形
// item - 数据项
function rectOf(item) {
  var widthPx = toPixel(item.宽, false);

  return {
    x: toPixel(item.横坐标, false),
    y: toPixel(item.纵坐标, true),
    w: widthPx,
    h: heightOf(item, widthPx),
  };
}

// 把一项报名进队列
// item    - 数据项
// image   - 图集对象
function register(item, image) {
  var rect = rectOf(item);

  // 纯色矩形
  if (item.色) {
    queue.add({
      层: queue.LAYER.board,
      draw: function (c) {
        c.fillStyle = item.色;
        c.fillRect(rect.x, rect.y, rect.w, rect.h);
      },
    });
    return;
  }

  // 图集帧
  queue.add({
    层: queue.LAYER.board,
    draw: function (c) {
      drawFrame(c, { img: image, frames: devData.帧 }, item.帧, rect);
    },
  });
}

// 建场景
function create(image) {
  var index;

  // 底：深灰，把旧画面彻底盖掉
  queue.add({
    层: queue.LAYER.bg,
    draw: function (c) {
      c.fillStyle = '#1b1b1f';
      c.fillRect(0, 0, screen.screenW, screen.screenH);
    },
  });

  // 数据里的每一项
  for (index = 0; index < devData.项目.length; index++) {
    register(devData.项目[index], image);
  }

  // 场景对外只有一个 update；这一版没有会动的东西
  return { update: function () {} };
}

// 等分包下来 → 加载图集 → 建场景 → 报就绪
watch.onReady('files', function () {
  var image = wx.createImage();

  image.onload = function () {
    try {
      runtime.set('scene', create(image));
      watch.mark('scene');
      console.log('[dev] 场景就绪：' + devData.项目.length + ' 项');
    } catch (e) {
      require('../boot/drawError.js').show(e);
    }
  };

  image.onerror = function (e) {
    require('../boot/drawError.js').show(
      new Error('图集加载失败：' + devData.图片路径 +
        '（' + ((e && e.errMsg) || '无 errMsg') + '）')
    );
  };

  image.src = devData.图片路径;
});
