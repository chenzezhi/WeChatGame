'use strict';

/* ==================== 功能 ====================
 * 人物行走 —— 每帧朝路线上的下一个格子中心走，到了就换下一个并发事件。
 *
 * 怎么用：var walk = walkPlayer.create(row, cells, rect); 然后每帧 walk.update(dt)。
 * 产出：改写的还是传进去那个 rect（画的地方读同一份）；
 *       到格 emit 'player.arrive'，参数是那个格子的编号。
 * 约定：走完最后一个回到第一个（固定循环，不做开关）；
 *       速度单位是"每秒几格"，换算用像素（行与列的比例长度不一样）。
 * ==============================================*/

var hooks = require('../../../support/hooks.js');

// 造一个会走的人物
// row   - 数据行：path 路线（格子编号数组）、speed 每秒几格、cell 现在站在第几格
// cells - 棋盘格子列表
// rect  - 人物矩形（像素），每帧按当前位置改写
// 返回 { update(dt) }
function create(row, cells, rect) {
  var path = row.path || [];
  var speed = row.speed || 0;
  var cellPx = cells && cells.length ? cells[0].rect.w : 0;

  // 脚的位置：横向取矩形中点，纵向取底边
  var fx = rect.x + rect.w / 2;
  var fy = rect.y + rect.h;

  // 起点在路线里的话，下一个目标是它后面那一格；不在就从路线头开始
  var at = 0;
  var start = path.indexOf(row.cell);
  if (start >= 0) at = (start + 1) % path.length;

  // 走一步
  // dt - 距上一帧的毫秒数
  function update(dt) {
    if (!path.length || !(speed > 0)) return;

    var target = cells[path[at] - 1];
    if (!target) throw new Error('[walk] path cell out of range: ' + path[at]);

    var tx = target.rect.x + target.rect.w / 2;
    var ty = target.rect.y + target.rect.h / 2;
    var dx = tx - fx;
    var dy = ty - fy;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var step = speed * cellPx * dt / 1000;

    if (dist <= step) {
      // 到格：落在格心，换下一个目标，报事件
      fx = tx;
      fy = ty;

      var arrived = path[at];
      at = (at + 1) % path.length;

      hooks.emit('player.arrive', arrived);
    } else {
      fx += dx / dist * step;
      fy += dy / dist * step;
    }

    // 写回矩形：脚不动，矩形跟着走
    rect.x = fx - rect.w / 2;
    rect.y = fy - rect.h;
  }

  return { update: update };
}

module.exports = {
  create: create,
};
