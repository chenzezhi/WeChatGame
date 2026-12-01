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
    step.stop();
    step.play();
  } catch (e) {
    console.error('[wire] 走路音效播放失败：' + ((e && e.message) || e));
  }
});

// 取一个数据字段，空和 "-" 都算没写
// 为什么要这一步：模板默认值就是 "-"，而 "-" 在 JS 里是真值，
// 直接 if (obj.xxx) 判断会把"没写"当成"写了"
function textOf(v) {
  var s = String(v === undefined || v === null ? '' : v).trim();
  return s === '-' ? '' : s;
}

// 按名字找界面对象
// 拿不到就返回 null：按压反应不该因为少一个对象就崩
function findObject(name) {
  var scene = runtime.get('scene') || {};
  var map = scene.objects;
  return (map && name) ? (map[name] || null) : null;
}

// 按下去 → 换成「按下帧」；松开或手指滑走 → 换回原帧
// 数据里写了 按下帧 的才有反应，没写的按下去什么都不变
hooks.on('按下', function (e) {
  var o = findObject(e.名字);
  if (!o) return;

  // 必须走 textOf：没写 按下帧 的对象（默认 "-"）按下去什么都不该变
  var next = textOf(o['按下帧']);
  if (!next) return;

  // 记住原来那张，松开时还回去（只记一次，连按不会丢原帧）
  if (o['按下前'] === undefined) o['按下前'] = o['帧'];
  o['帧'] = next;
});

// 恢复原帧：抬起和取消都是这一件事
function releaseFrame(e) {
  var o = findObject(e.名字);

  if (!o || o['按下前'] === undefined) return;

  o['帧'] = o['按下前'];
  o['按下前'] = undefined;
}

hooks.on('抬起', releaseFrame);
hooks.on('取消', releaseFrame);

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

console.log('[wire] 接线：到达格子 → 走路音效；按下/抬起 → 按压换帧；点击 → 日志');
