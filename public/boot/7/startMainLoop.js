'use strict';

/* ==================== 功能 ====================
 * 第 7 步 启动主循环 —— 让画面每帧刷新。
 *
 * 只管重复，不管重复的是什么。只认场景和渲染器。
 * ==============================================*/

var runtime = require('../../support/runtime.js');
var renderer = require('../../support/renderer.js');

/* ==================== 约定 ====================
 * 只依赖 scene 和渲染器，不许依赖别的
 * 每帧顺序固定：算 dt → 暂停就跳过 update → renderer.draw
 * dt 上限 100ms（切后台回来不许一次跳完）
 * 切后台暂停：不推进、不排下一帧
 * 回前台重置 last：回来第一帧 dt 约等于 0，不补算离开的时间
 * 整帧包 try/catch，出错也要照常请求下一帧
 * 文件里禁止出现游戏名词（monster / bullet / cell / shop）
 * ==============================================*/

/* ==================== 注意 ====================
 * 第 3 步建的 cax 舞台这里不再调用。
 * 所有绘制都走渲染队列，舞台暂时闲置；
 * 等素材管线定了，再决定 cax 是留着还是删掉。
 * ==============================================*/

var MAX_DT = 100;    // 单帧最长耗时，单位 ms；掉帧保护
var last = 0;        // 上一帧时间戳，单位 ms
var running = false; // 防止重复启动
var paused = false;  // 是否在后台暂停中
var queued = false;  // 是否已经排了下一帧，防止重复排

// 排下一帧。已经在排队就不重复排
function schedule() {
  if (queued) return;
  queued = true;

  requestAnimationFrame(function () {
    queued = false;
    frame();
  });
}

// 挂生命周期：切后台停帧，回前台从头计时
// 只在第一次启动时挂一次
function bindLife() {
  if (typeof wx === 'undefined') return;

  // 切后台：标记暂停，正在排的帧跑完就停
  if (wx.onHide) {
    wx.onHide(function () {
      paused = true;
    });
  }

  // 回前台：从现在重新计时，第一帧 dt 约等于 0
  if (wx.onShow) {
    wx.onShow(function () {
      if (!running) return;
      paused = false;
      last = Date.now();
      schedule();
    });
  }
}

// 启动循环，由主文件在场景就绪后调用
function start() {
  if (running) return;
  running = true;
  last = Date.now();
  bindLife();
  schedule();
}

// 走一帧：算间隔 → 推进逻辑 → 画一帧 → 请求下一帧
function frame() {
  // 暂停期间什么都不做，也不排下一帧
  if (paused) return;

  var now = Date.now();
  var dt = now - last;
  last = now;

  // 切后台回来间隔可能很大，钳住，避免单位瞬移
  if (dt > MAX_DT) dt = MAX_DT;

  // 时间倍率（HUD 的速度按钮写的）：只是把 dt 放大，逻辑一行都不用改
  var mul = Number(runtime.get('时间倍率')) || 1;
  if (mul > 0 && mul !== 1) dt = dt * mul;

  var ctx = runtime.get('ctx');
  var scene = runtime.get('scene');

  try {
    // 暂停（菜单开着）：逻辑不动，画面照画，菜单才能盖在上面
    if (!runtime.get('暂停')) {
      if (scene) scene.update(dt);
    }

    renderer.draw(ctx);
  } catch (e) {
    // 一帧出错不能让循环停摆，但也不能默默黑屏：直接画到屏幕上
    console.error('[loop] 一帧出错：' + (e && e.message));
    require('../drawError.js').show(e);
  }

  schedule();
}

module.exports = {
  start: start,
};
