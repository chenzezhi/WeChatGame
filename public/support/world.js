'use strict';

/* ==================== 功能 ====================
 * 战场变换 —— 只给"在棋盘上动的东西"用的整体缩放。
 *
 * 战斗时看棋盘要视野开阔：棋盘、人物、篝火、怪物、子弹一起缩小；
 * 界面（商店、HUD、银币、齿轮、垃圾桶）一律不缩。
 * ==============================================*/

var runtime = require('./runtime.js');
var screen = require('../boot/2/setCoordinateBase.js');

// 现在的缩放信息（wave 写进 runtime）
function zoom() {
  var z = runtime.get('缩放');
  if (!z || !(z.倍数 > 0) || z.倍数 === 1) return null;
  return z;
}

// 开始画战场：需要缩放就压栈并变换，返回 true 表示"记得 end"
function begin(c) {
  var z = zoom();
  if (!z || !c) return false;

  c.save();
  c.translate(z.x, z.y);
  c.scale(z.倍数, z.倍数);
  c.translate(-z.x, -z.y);
  return true;
}

// 结束
function end(c, opened) {
  if (opened && c) c.restore();
}

module.exports = {
  zoom: zoom,
  begin: begin,
  end: end,
};
