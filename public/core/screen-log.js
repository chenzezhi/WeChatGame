'use strict';

/* ==================== 功能 ====================
 * ScreenLog —— 屏幕日志
 *
 * 把关键信息和报错直接画在画布上，手机上不开控制台也能看到。
 * 同时会把 console.log / console.error 的内容抄一份进来。
 * ==============================================*/

/* ==================== 用法 ====================
 * const ScreenLog = require('./screen-log.js');
 *
 * ScreenLog.install();              // 接管 console（一次性）
 * ScreenLog.push('分包加载完成');    // 手动记一条
 * ScreenLog.drawInto(ctx, canvas);  // 在画布上画出来
 * ================================*/

/* ==================== 注意 ====================
 * 只保留最后 MAX_LINES 条，新的在最下面。
 * 画在画布左下角，半透明底板，字号按画布宽度算。
 * ==============================================*/

// 最多保留多少行
const MAX_LINES = 12;

// 已记录的日志：{ text, error }
const lines = [];

// 是否显示（默认显示，调试完可以关掉）
let visible = true;

// 是否已经接管 console
let installed = false;

// 显示 / 隐藏
function setVisible(v) {
  visible = !!v;
}

function isVisible() {
  return visible;
}

// 记一条日志
// text - 内容
// isError - 是否错误（红色）
function push(text, isError) {
  const s = String(text == null ? '' : text);

  lines.push({ text: s, error: !!isError });
  if (lines.length > MAX_LINES) lines.shift();
}

// 清空
function clear() {
  lines.length = 0;
}

// 接管 console，让所有 log / error 也进屏幕日志
function install() {
  if (installed) return;
  installed = true;

  if (typeof console === 'undefined') return;

  const oldLog = console.log;
  const oldErr = console.error;

  console.log = function () {
    push(Array.prototype.slice.call(arguments).join(' '), false);
    if (oldLog) oldLog.apply(console, arguments);
  };

  console.error = function () {
    push(Array.prototype.slice.call(arguments).join(' '), true);
    if (oldErr) oldErr.apply(console, arguments);
  };
}

// 把日志画到画布上（左下角，从下往上堆）
// ctx - Canvas 2D 上下文
// canvas - 用来取宽高
function drawInto(ctx, canvas) {
  if (!visible || !ctx || !canvas || !lines.length) return;

  const w = canvas.width;
  const h = canvas.height;

  const size = Math.max(10, Math.round(w * 0.022));
  const lineH = size * 1.35;
  const pad = size * 0.5;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = size + 'px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // 底板
  const boxH = lines.length * lineH + pad * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, h - boxH, w, boxH);

  // 文字：最后一条在最下面
  for (let i = 0; i < lines.length; i++) {
    const item = lines[i];
    ctx.fillStyle = item.error ? '#ff8080' : '#d6e2f0';
    ctx.fillText(item.text.slice(0, 60), pad, h - boxH + pad + i * lineH);
  }

  ctx.restore();
}

module.exports = {
  push: push,
  clear: clear,
  install: install,
  setVisible: setVisible,
  isVisible: isVisible,
  drawInto: drawInto,
};
