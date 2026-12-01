'use strict';

/* ==================== 功能 ====================
<<<<<<< HEAD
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
=======
 * 启动编排 —— 从画布到游戏的第一帧
 *
 * 一行一个步骤，从上往下就是启动顺序：
 *   装日志 → 建画布 → 铺底 → 拉分包 → 进游戏 → 跑循环
 * 具体每一步的实现都在各自的模块里，这里只负责接起来。
 * ==============================================*/

/* ==================== 用法 ====================
 * require('./app.js').start();   // 入口文件里唯一的一行
 * ==============================================*/

var ScreenLog = require('../core/screen-log.js');
var Loading = require('./loading.js');
var ErrorScreen = require('./errorScreen.js');
var Loop = require('./loop.js');

// 启动整个游戏
function start() {
  try {
    // 0. 屏幕日志：手机上不开控制台也能看到关键信息
    ScreenLog.install();
    ScreenLog.setVisible(false);   // 调试时改回 true
    ScreenLog.push('[game] 开始启动');

    // 1. 引擎：require 进来会调 wx.createCanvas()，那一次就是唯一的上屏画布
    var cax = require('../../libs/cax.js');

    // 2. 舞台：必须无参构造，内部直接复用那块上屏画布
    var stage = createStage(cax);

    // 3. 铺底色，后面所有内容都画在它上面
    stage.add(new cax.Rect(stage.canvas.width, stage.canvas.height, { fillStyle: '#fefeff' }));

    // 4. 拉资源分包，加载完再进游戏
    loadAssets(stage, function () {
      boot(cax, stage);
    });
  } catch (e) {
    ErrorScreen.show(e);
  }
}

// 创建舞台
// cax - 引擎模块
// 返回 cax.Stage
function createStage(cax) {
  var stage = new cax.Stage();

  // 命中测试用矩形，比像素级检测快很多，也够用
  stage.hitAABB = true;

  return stage;
}

// 加载资源分包，完成后调 onDone
// stage  - 用来画进度
// onDone - 加载完成后的回调
function loadAssets(stage, onDone) {
  // 老环境或开发者工具不支持分包时，直接往下走
  if (typeof wx === 'undefined' || !wx.loadSubpackage) {
    console.log('[game] 当前环境不支持分包，跳过加载');
    onDone();
    return;
  }

  ScreenLog.push('[game] 加载资源分包…');
  Loading.draw(stage, '资源加载中', 0, false);

  var task = wx.loadSubpackage({
    name: 'assets',
    success: function () {
      console.log('[game] 资源分包加载完成');
      ScreenLog.push('[game] 分包加载完成');
      onDone();
    },
    fail: function (err) {
      var msg = (err && (err.errMsg || err.message)) || '未知错误';
      console.error('[game] 分包加载失败：' + msg);
      ScreenLog.push('[game] 分包失败：' + msg, true);
      Loading.draw(stage, '资源加载失败，请退出重进', 0, true);
    },
  });

  // 有进度就实时画出来
  if (task && task.onProgressUpdate) {
    task.onProgressUpdate(function (res) {
      Loading.draw(stage, '资源加载中', res.progress || 0, false);
    });
  }
}

// 真正的启动：场景装配 + 主循环
// cax   - 引擎模块
// stage - 舞台
function boot(cax, stage) {
  try {
    // demo 负责整个画面的装配（一张表格描述所有静态内容）
    require('../core/demo.js').start({ cax: cax, stage: stage });

    Loop.start(stage);

    console.log('[game] 启动，画布 ' + stage.canvas.width + 'x' + stage.canvas.height);
  } catch (e) {
    ErrorScreen.show(e);
>>>>>>> fd19846 (auto: 自动提交更新)
  }
}

module.exports = {
  start: start,
};
