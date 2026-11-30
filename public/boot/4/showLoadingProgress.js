'use strict';

/* ==================== 功能 ====================
 * 第 4 步 显示加载进度 —— 让玩家在下载时有反馈。
 *
 * 文案和样式都写死，不做配置。只在进度变化时重画，不是每帧画。
 * 不依赖任何素材：素材还没到，它就是唯一的画面。
 * ==============================================*/

var runtime = require('../../support/runtime.js');

/* ==================== 约定 ====================
 * 用物理像素画：先复位变换，坐标全按 canvas.width / height 算
 * 这样不管 dpr 多少、第 3 步有没有设过变换，都能画对
 * 失败只有两条文案：网络类 / 未知类
 * 网络判定只看 timeout / network / request:fail
 * errMsg 原文只进日志，不给玩家看
 * ==============================================*/

var TEXT = '资源加载中';                   // 正常态文案
var TEXT_NET = '网络异常，请检查网络';      // 网络类失败文案
var TEXT_UNKNOWN = '未知错误，请退出重进';  // 其它失败文案

// 判断错误是不是网络问题
// errMsg - 平台返回的原始错误文本
// 返回 true 表示网络类
function isNetError(errMsg) {
  return /timeout|network|request:fail/i.test(String(errMsg || ''));
}

// 取失败时给玩家看的那句话
// errMsg - 平台返回的原始错误文本
// 返回一句人话，不含技术词
function failText(errMsg) {
  return isNetError(errMsg) ? TEXT_NET : TEXT_UNKNOWN;
}

// 画一帧加载界面
// percent - 进度 0~100
// errMsg  - 有值表示失败态，界面只显示 failText 的结果
function draw(percent, errMsg) {
  // 已经报过致命错：不去抢错误屏
  if (runtime.get('fatal')) return;

  var canvas = runtime.get('canvas');
  var ctx = runtime.get('ctx');
  if (!canvas || !ctx) return;

  var w = canvas.width;
  var h = canvas.height;
  var isError = !!errMsg;

  // 文字大小按画布宽度算，换机型不会太小
  var size = Math.max(12, Math.round(w * 0.045));

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // 1 铺底色，盖住上一帧
  ctx.fillStyle = '#fefeff';
  ctx.fillRect(0, 0, w, h);

  // 2 居中写文案
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isError ? '#c0392b' : '#2c3440';
  ctx.fillText(isError ? failText(errMsg) : TEXT, w / 2, h / 2 - size);

  // 3 正常态画进度条和百分比
  if (!isError) {
    var barW = w * 0.6;
    var barH = Math.max(6, Math.round(size * 0.35));
    var bx = (w - barW) / 2;
    var by = h / 2 + size * 0.5;

    // 槽
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(bx, by, barW, barH);

    // 已加载部分
    var p = Math.max(0, Math.min(100, percent || 0));
    ctx.fillStyle = '#4a7ebb';
    ctx.fillRect(bx, by, barW * p / 100, barH);

    // 百分比数字
    ctx.fillStyle = '#2c3440';
    ctx.font = Math.round(size * 0.75) + 'px sans-serif';
    ctx.fillText(Math.round(p) + '%', w / 2, by + barH + size * 0.8);
  }

  ctx.restore();
}

module.exports = {
  draw: draw,
  failText: failText,
};

// 模块一加载就先画一帧
// 这样启动之后屏幕上一定有字：黑屏就说明死在第三步之前
draw(0);
