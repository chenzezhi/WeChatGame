'use strict';

/* ==================== 功能 ====================
 * 第 7 步 启动主循环 —— 让画面每帧刷新。
 *
 * 只管重复，不管重复的是什么。只认舞台和场景两样东西。
 * ==============================================*/

var runtime = require('../../support/runtime.js');

var MAX_DT = 100;    // 单帧最长耗时，单位 ms；掉帧保护
var last = 0;        // 上一帧时间戳，单位 ms
var running = false; // 防止重复启动

// 启动循环，由主文件在场景就绪后调用
function start() {
  if (running) return;
  running = true;
  last = Date.now();
  requestAnimationFrame(frame);
}

// 走一帧：算间隔 → 推进逻辑 → 提交静态层 → 画动态层 → 请求下一帧
function frame() {
  var now = Date.now();
  var dt = now - last;
  last = now;

  // 切后台回来间隔可能很大，钳住，避免单位瞬移
  if (dt > MAX_DT) dt = MAX_DT;

  var stage = runtime.get('stage');
  var ctx = runtime.get('ctx');
  var scene = runtime.get('scene');

  try {
    // 1 推进逻辑：坐标、状态、计时器
    if (scene) scene.update(dt);
    // 2 提交静态层：清屏 + 画引擎对象树
    if (stage) stage.update();
    // 3 画动态层：单位、子弹、特效、界面
    if (scene) scene.paint(ctx);
  } catch (e) {
    // 一帧出错不能让循环停摆
    console.error('[loop] 一帧出错：' + (e && e.message));
  }

  requestAnimationFrame(frame);
}

module.exports = { start: start };
