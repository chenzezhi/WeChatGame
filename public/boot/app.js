'use strict';

/* ==================== 功能 ====================
 * 主文件 —— 按固定顺序把七个步骤接起来，然后不管了。
 *
 * 引入顺序就是执行顺序，目录 1~7 就是第 1~7 步。
 * 这里只出现引入和兜底，不出现任何实现。
 * ==============================================*/

/* ==================== 兜底 ====================
 * start() 里的 try/catch 只能接住"同步段"的错误。
 * 分包回调、图片 onload 这些异步里抛的错接不住，
 * 会变成未捕获异常 —— 表现就是黑屏且没有任何提示。
 * wx.onError 专门收这一类，收到就画到屏幕上。
 * ==============================================*/

if (typeof wx !== 'undefined' && wx.onError) {
  wx.onError(function (res) {
    var msg = (res && (res.message || res.errMsg)) || String(res);
    require('./drawError.js').show(new Error(msg));
  });
}

// 启动整条链，由入口文件调用一次
function start() {
  try {
    // 第 1 步 开启屏幕日志：让日志显示在屏幕上
    require('./1/enableScreenLog.js');

    // 第 2 步 统一坐标的单位和原点：全项目一套口径
    require('./2/setCoordinateBase.js');

    // 第 3 步 建立舞台：拿到唯一的上屏画布和 2D 上下文
    require('./3/createStage.js');

    // 第 4 步 显示加载进度：让玩家在下载时有反馈
    require('./4/showLoadingProgress.js');

    // 第 5 步 下载资源包：把文件弄到本地，达到"可读"
    require('./5/downloadResourcePackage.js');

    // 第 6 步 场景：把数据、素材、对象装成能跑的场景
    require('./6/scene.js');

    // 第 7 步 启动主循环：场景就绪后让画面每帧刷新
    var watch = require('./readyWatch.js');
    var loop = require('./7/startMainLoop.js');
    watch.onReady('scene', loop.start);
  } catch (e) {
    // 任何一步失败都画到屏幕上，不许白屏
    require('./drawError.js').show(e);
  }
}

module.exports = {
  start: start,
};
