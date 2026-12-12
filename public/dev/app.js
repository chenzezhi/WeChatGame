'use strict';

/* ==================== 功能 ====================
 * 主文件（新链版）—— 七步顺序照旧，只有第 6 步换成 dev/6-scene.js。
 *
 * 第 1~5、7 步原样复用 public/boot 里的实现（骨架不变）；
 * 第 6 步换成"读 dev 数据、用新工具建对象"的版本。
 * ==============================================*/

/* ==================== 约定 ====================
 * 顺序 = 执行顺序，不写调用
 * 只换第 6 步，其余照抄 boot/app.js
 * 任何一步失败都画到屏幕上
 * ==============================================*/

try {
  // 第 1 步 开启屏幕日志：让日志显示在屏幕上
  require('../boot/1/enableScreenLog.js');

  // 第 2 步 统一坐标的单位和原点
  require('../boot/2/setCoordinateBase.js');

  // 第 3 步 建立舞台：拿到唯一的上屏画布和 2D 上下文
  require('../boot/3/createStage.js');

  // 第 4 步 显示加载进度
  require('../boot/4/showLoadingProgress.js');

  // 第 5 步 下载资源包
  require('../boot/5/downloadResourcePackage.js');

  // 第 6 步 场景（新版：dev 数据 + 新工具）
  require('./6-scene.js');

  // 第 7 步 启动主循环
  var watch = require('../boot/readyWatch.js');
  var loop = require('../boot/7/startMainLoop.js');
  watch.onReady('scene', loop.start);
} catch (e) {
  require('../boot/drawError.js').show(e);
}

// 入口固定导出 start
module.exports = {
  start: function () {},
};
