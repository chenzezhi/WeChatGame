'use strict';

/* ==================== 功能 ====================
 * 移动一步 —— 从当前位置沿直线朝目标走一段，走不到就走一段，走到了就落在目标上。
 *
 * 怎么用：var r = moveTo.step({x:0,y:0}, {x:10,y:0}, 4);
 *         r → { x, y, arrived }
 * 约定：纯几何，不认识速度、不认识时间；要走的距离由上层算好（路程 = 速度 × 时间）。
 * ==============================================*/

// 走一步
// from     - 当前位置 { x, y }
// to       - 目标位置 { x, y }
// distance - 这一步最多能走多远，像素
// 返回 { x, y, arrived }：arrived 为 true 表示正好落在目标上
function step(from, to, distance) {
  var dx = to.x - from.x;
  var dy = to.y - from.y;
  var dist = Math.sqrt(dx * dx + dy * dy);

  // 这一步就到得了：落在目标上
  if (dist <= distance) return { x: to.x, y: to.y, arrived: true };

  return {
    x: from.x + dx / dist * distance,
    y: from.y + dy / dist * distance,
    arrived: false,
  };
}

module.exports = {
  step: step,
};
