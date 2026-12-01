'use strict';

/* ==================== 功能 ====================
 * 错误屏 —— 启动失败时的兜底显示
 *
 * 启动一旦失败，用户只会看到微信启动页一直转圈，
 * 所以这里直接把错误信息画到屏幕上，一眼能看到原因。
 * ==============================================*/

/* ==================== 用法 ====================
 * var ErrorScreen = require('./errorScreen.js');
 *
 * try { ... } catch (e) { ErrorScreen.show(e); }
 * ==============================================*/

// 把错误画到屏幕
// error - 错误对象，优先显示 stack
function show(error) {
  // 拼出可读文本：优先调用栈，其次消息，最后强转
  var msg = (error && (error.stack || error.message)) || String(error);

  // 控制台也留一份，方便在开发者工具里复制
  console.error('[game] 启动失败：' + msg);

  try {
    var info = wx.getSystemInfoSync();

    var dpr = info.pixelRatio || 1;
    var w = info.windowWidth || 375;
    var h = info.windowHeight || 667;

    // 前面已经建过上屏画布时，这里拿到的是离屏画布，但同样能显示
    var canvas = wx.createCanvas();
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 深红底 + 亮红字，一眼看出是报错
    ctx.fillStyle = '#1a0000';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#ff6b6b';
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';

    // 最多 26 行、每行 42 字符，防止超出屏幕
    var lines = String(msg).split('\n');
    for (var i = 0; i < lines.length && i < 26; i++) {
      ctx.fillText(lines[i].slice(0, 42), 12, 30 + i * 20);
    }
  } catch (e) {
    // 连错误屏都画不出来，只能打控制台
    console.error('[game] 连错误都画不出来：' + (e && e.message));
  }
}

module.exports = {
  show: show,
};
