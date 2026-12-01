'use strict';

/* ==================== 功能 ====================
 * 第 6 步 5 绑定触摸 —— 触摸进来，问清楚点到了谁，然后报事件。
 *
 * 到这里为止仍然没有业务：它只把"手指动了"变成"某个名字被点了"。
 * 谁要响应，去 6-4 bindWire 里 on 一下，这一页不动。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var hooks = require('../../../support/hooks.js');
var touch = require('../../../support/touch.js');
var hitTest = require('../../../support/hitTest.js');
var screen = require('../../2/setCoordinateBase.js');

/* ==================== 约定 ====================
 * 可点清单由场景给（scene.clickable），顺序就是画面上的先后，后登记的盖在上面
 * 事件名来自数据：点的是 点击 列的值，拖的是 拖动 列的值，代码里不写死事件名
 * 抬起时落在同一个东西上才算点击；拖动过的不算（防手滑）
 * 按下在 A、抬起在 B —— 不算任何点击
 * 这里不许出现 wx 的触摸 API：那些都在 support/touch.js 里
 * 通用手势（按下 / 拖动）用固定的中文名，具体动作才用数据里的名字
 * ==============================================*/

// 场景给的可点清单，rect 已经是比例
var scene = runtime.get('scene');
var spots = (scene && scene.clickable) || [];

// 重建场景时先清空，避免上一轮的影子还在
hitTest.clear();
for (var i = 0; i < spots.length; i++) hitTest.register(spots[i]);

// 按下时命中的那一项，抬起时要拿它比对
var pressed = null;

// 事件参数：所有输入事件都用这个形状，处理者不用猜
// spot - 命中的那一项
// t    - 触摸记录
function info(spot, t) {
  return { 名字: spot.名字, 事件: spot.点击 || spot.拖动, x: t.x, y: t.y };
}

// 报一个数据命名的事件；没写就不报
function fire(name, spot, t) {
  if (!name) return;
  hooks.emit(name, info(spot, t));
}

// 画面整体缩放时，手指的屏幕坐标要反解回"内容坐标"，否则点哪都不对
// renderer 的变换是：屏幕 = zoom + k × (内容 - zoom)，反过来就是下面这行
function toContent(t) {
  var z = runtime.get('缩放');

  if (!z || !(z.倍数 > 0) || z.倍数 === 1) return t;

  var px = t.x * screen.screenW;
  var py = t.y * screen.screenH;
  var k = z.倍数;

  return {
    x: (z.x + (px - z.x) / k) / screen.screenW,
    y: (z.y + (py - z.y) / k) / screen.screenH,
    阶段: t.阶段,
    拖动过: t.拖动过,
  };
}

touch.bind({ w: screen.screenW, h: screen.screenH }, function (raw) {
  var t = toContent(raw);
  // 按下：记住点到了谁，同时报一个通用手势
  if (t.阶段 === '按下') {
    pressed = hitTest.at(t.x, t.y);
    if (pressed) hooks.emit('按下', info(pressed, t));
    return;
  }

  // 拖动：按住的那一项自己说要不要（数据里 拖动 列写了才报）
  if (t.阶段 === '拖动') {
    if (pressed) fire(pressed.拖动, pressed, t);
    return;
  }

  // 取消：手指跑出屏幕之类，不算点击，但按住的东西得恢复
  if (t.阶段 === '取消') {
    var lost = pressed;
    pressed = null;
    if (lost) hooks.emit('取消', info(lost, t));
    return;
  }

  // 抬起：先报通用手势（按压态靠它恢复），再判断算不算点击
  var up = pressed;
  pressed = null;

  if (!up) return;

  hooks.emit('抬起', info(up, t));

  if (t.拖动过) return;
  if (hitTest.at(t.x, t.y) !== up) return;

  fire(up.点击, up, t);
});

console.log('[touch] 可点 ' + spots.length + ' 处');
