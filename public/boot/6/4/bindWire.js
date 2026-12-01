'use strict';

/* ==================== 功能 ====================
 * 第 6 步 4 接线 —— 把事件接到表现上。
 *
 * 事件由别处触发（比如人物到达格子），这里只负责"听到之后做什么"。
 * 加一个反应 = 在这里多注册一行，不动触发方。
 * ==============================================*/

var hooks = require('../../../support/hooks.js');
var runtime = require('../../../support/runtime.js');

/* ==================== 约定 ====================
 * 只注册，不触发；触发是别的步骤的事
 * 拿不到素材就安静跳过，不报错（音效缺失不该让游戏崩）
 * 事件名要和触发方一模一样，写错就永远收不到
 * 输入事件的参数都是一个对象：{ 名字, 事件, x, y }
 * ==============================================*/

// 点一下的反馈：先只写日志，屏幕日志条里看得见 —— 触摸通没通一眼就知道
// action - 中文动作名，只用于日志
// e      - 输入事件参数 { 名字, 事件, x, y }
function logTap(action, e) {
  console.log('[wire] ' + action + ' ' + e.名字 + ' @' +
    Number(e.x).toFixed(2) + ',' + Number(e.y).toFixed(2));
}

// 人物到达一个格子 → 播一次走路音效
// n - 到达的格子编号
hooks.on('到达格子', function (n) {
  var assets = runtime.get('assets') || {};
  var step = assets.step && assets.step.audio;

  // 没有音效就当没这回事
  if (!step) return;

  // 先停再播：连着走格子时也能每次都听到，不会因为"正在播"被忽略
  try {
    step.seek(0);
    step.play();
  } catch (e) {
    console.error('[wire] 走路音效播放失败：' + ((e && e.message) || e));
  }
});

// 点格子 → 记一笔。以后改成“人物走过去”只需换这一行
hooks.on('点击格子', function (e) {
  logTap('点到格子', e);
});

// 点卡槽 → 记一笔。以后这里接选卡、上阵
hooks.on('点击卡槽', function (e) {
  logTap('选卡', e);
});

// 刷新商店
hooks.on('点击刷新', function (e) {
  logTap('刷新', e);
});

// 开始战斗
hooks.on('点击开始战斗', function (e) {
  logTap('开始战斗', e);
});

console.log('[wire] 接线：到达格子 → 走路音效；点击格子 / 卡槽 / 按钮 → 日志');
