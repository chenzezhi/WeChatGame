'use strict';

/* ==================== 功能 ====================
 * 错误屏 —— 启动失败时把原因画在屏幕上。
 *
 * 没有它，任何一步出错都只能看到黑屏，完全不知道发生了什么。
 * 只画字，不依赖任何素材：素材加载失败时它也必须能用。
 * ==============================================*/

var runtime = require('../support/runtime.js');

/* ==================== 用法 ====================
 * try { … } catch (e) { require('./drawError.js').show(e); }
 * ==============================================*/

/* ==================== 约定 ====================
 * 优先画 error.stack，没有再画 error.message
 * 用物理像素画（临时复位变换），不管 dpr 多少都对
 * 画不出来也绝不抛错，否则会把启动链再次打断
 * 最多 30 行、每行 40 字，防止写满屏幕看不到头
 * ==============================================*/

// 把错误画到屏幕上
// error - 错误对象，或任意值
function show(error) {
  var msg = (error && (error.stack || error.message)) || String(error);

  // 控制台也留一份，方便在开发者工具里复制
  console.error('[boot] 启动失败：' + msg);

  // 立一个致命标志：之后所有绘制都停手，红屏不会被白屏/黑屏盖掉
  runtime.set('fatal', msg);

  try {
    // 第 3 步跑过才有上屏画布；没跑过就自己拿一块
    // 否则第三步就挂的时候，错误屏也画不出来，只能黑屏
    var canvas = runtime.get('canvas');
    if (!canvas && typeof wx !== 'undefined' && wx.createCanvas) {
      canvas = wx.createCanvas();
    }

    var ctx = runtime.get('ctx');
    if (!ctx && canvas) ctx = canvas.getContext('2d');

    if (!canvas || !ctx) return;

    // 用物理像素画：先复位变换，再按 canvas 实际宽高铺满
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 深红底 + 亮红字，一眼认出是报错屏，不是黑屏
    ctx.fillStyle = '#1a0000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    var size = Math.max(14, Math.round(canvas.width / 26));
    var lineH = Math.round(size * 1.5);
    var maxChars = 40;

    ctx.fillStyle = '#ff6b6b';
    ctx.font = size + 'px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // 逐行写，超长截断，超行数不写
    var lines = String(msg).split('\n');
    for (var i = 0; i < lines.length && i < 30; i++) {
      ctx.fillText(lines[i].slice(0, maxChars), size * 0.5, size * 0.5 + i * lineH);
    }

    ctx.restore();
  } catch (e) {
    // 连错误屏都画不出来，只能靠控制台了
    console.error('[boot] 错误屏也画不出来：' + (e && e.message));
  }
}

module.exports = {
  show: show,
};
