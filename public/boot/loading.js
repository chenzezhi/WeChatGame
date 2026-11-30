'use strict';

/* ==================== 功能 ====================
 * 加载界面 —— 启动阶段的唯一视觉
 *
 * 只用 canvas 原生 API 画，不依赖任何素材，
 * 所以素材还没加载完、甚至加载失败时，它都能正常工作。
 * ==============================================*/

/* ==================== 用法 ====================
 * var Loading = require('./loading.js');
 * Loading.draw(stage, '资源加载中', 42, false);
 * ==============================================*/

// 在画布上画一行提示 + 一条进度条
// stage   - cax 舞台，用来拿 canvas
// text    - 提示文字
// percent - 进度 0~100
// isError - true 时只画红字，不画进度条
function draw(stage, text, percent, isError) {
  var canvas = stage.canvas;
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var w = canvas.width;
  var h = canvas.height;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // 底色：浅色，和游戏内底色一致，切换时不闪
  ctx.fillStyle = '#fefeff';
  ctx.fillRect(0, 0, w, h);

  // 提示文字
  var size = Math.max(12, Math.round(w * 0.05));
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isError ? '#c0392b' : '#2c3440';
  ctx.fillText(text, w / 2, h / 2 - size);

  // 进度条：错误态不画
  if (!isError) {
    var barW = w * 0.6;
    var barH = Math.max(6, size * 0.4);
    var bx = (w - barW) / 2;
    var by = h / 2 + size * 0.4;

    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(bx, by, barW, barH);

    ctx.fillStyle = '#4a7ebb';
    ctx.fillRect(bx, by, barW * Math.max(0, Math.min(100, percent)) / 100, barH);

    ctx.fillStyle = '#2c3440';
    ctx.font = Math.round(size * 0.7) + 'px sans-serif';
    ctx.fillText(Math.round(percent) + '%', w / 2, by + barH + size * 0.7);
  }

  ctx.restore();

  // 屏幕日志一起画（左下角），加载阶段也能看到日志
  require('../core/screen-log.js').drawInto(ctx, canvas);
}

module.exports = {
  draw: draw,
};
