'use strict';

/* ==================== 功能 ====================
 * 沿格子走 —— 把"路线游标 + 移动一步"接到一块矩形上，每帧推一下。
 *
 * 怎么用：var m = moveAlongPath.create(row, cells, rect); 每帧 m.update(dt)。
 * 产出：改写的还是传进去那个 rect；到格 emit row.arrive，参数 = 格子编号。
 * 约定：事件名从数据来，这里不写死；这一步走多远 = 速度 × 一格像素 × dt / 1000。
 * ==============================================*/

var moveTo = require('../../../support/moveTo.js');
var followPath = require('../../../support/followPath.js');
var hooks = require('../../../support/hooks.js');
var screen = require('../../2/setCoordinateBase.js');

// 造一个沿路线走的东西
// row   - 数据行：path 路线、speed 每秒几格、cell 现在站在第几格、arrive 到格事件名
// cells - 目标表：格子列表（从 1 开始）
// rect  - 矩形（像素），每帧按当前位置改写
// 返回 { update(dt) }
function create(row, cells, rect) {
  var cursor = followPath.create(row.path, cells, row.cell);
  var cellPx = cells.length ? cells[0].rect.w : 0;

  // 落点也要往下挪同样的量，不然第一步就会跳回格心（和 placePlayer 用的是同一个值）
  var drop = row.drop ? row.drop * screen.screenH : 0;

  // 脚的位置：横向取矩形中点，纵向取底边
  var fx = rect.x + rect.w / 2;
  var fy = rect.y + rect.h;

  // 走一步
  // dt - 距上一帧的毫秒数
  function update(dt) {
    var target = cursor.target();
    var to = { x: target.x + target.w / 2, y: target.y + target.h / 2 + drop };
    var distance = row.speed * cellPx * dt / 1000;

    var moved = moveTo.step({ x: fx, y: fy }, to, distance);
    fx = moved.x;
    fy = moved.y;

    // 落点即到格：报事件，然后换下一个目标
    if (moved.arrived) hooks.emit(row.arrive, cursor.advance());

    rect.x = fx - rect.w / 2;
    rect.y = fy - rect.h;
  }

  return { update: update };
}

module.exports = {
  create: create,
};
