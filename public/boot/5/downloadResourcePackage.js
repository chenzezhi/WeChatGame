'use strict';

/* ==================== 功能 ====================
 * 第 5 步 下载资源包 —— 把文件弄到本地，达到"可读"。
 *
 * 可读不等于能用：图集还要解码、建对象才能画。
 * 那些属于第 6 步的事。
 * ==============================================*/

var watch = require('../readyWatch.js');
var loading = require('../4/showLoadingProgress.js');

var NAME = 'assets';   // 资源包名，写死
var STEP = 1;          // 进度节流：变化 1% 才重画
var lastPercent = -1;  // 上次画过的进度

// 环境不支持分包（开发工具或老版本）：直接算就绪
if (typeof wx === 'undefined' || !wx.loadSubpackage) {
  watch.mark('files');
} else {
  var task = wx.loadSubpackage({
    name: NAME,

    // 下载完：文件可读，通知下游
    success: function () {
      watch.mark('files');
    },

    // 下载失败：原文进日志，屏幕上直接显示原因，别只留个黑屏
    fail: function (err) {
      var msg = (err && (err.errMsg || err.message)) || '';
      console.error('[files] 资源包下载失败：' + msg);
      require('../drawError.js').show(new Error('资源包下载失败：' + msg));
    },
  });

  // 进度回调可能很密，节流后再重画
  if (task && task.onProgressUpdate) {
    task.onProgressUpdate(function (res) {
      var p = Math.floor(res.progress || 0);
      if (p - lastPercent < STEP) return;
      lastPercent = p;
      loading.draw(p);
    });
  }
}
