'use strict';

/* ==================== 功能 ====================
 * 沿格子走 —— 把"路线游标 + 移动一步"接到一块矩形上，每帧推一下。
 *
 * 怎么用：var m = moveAlongPath.create(row, cells, rect); 每帧 m.update(dt)。
 * 产出：改写的还是传进去那个 rect；到格把格子编号写进 state.arrivedCell（这一帧的）。
 * 约定：这里不发事件（什么时候发看 triggers/table.js）；一步走多远 = 速度 × 一格像素 × dt / 1000。
 * ==============================================*/

var moveTo = require('../../../support/moveTo.js');
var followPath = require('../../../support/followPath.js');
var state = require('./parts/state.js');
var footPoint = require('./footPoint.js');

// 造一个沿路线走的东西
// row   - 数据行：path 路线、speed 每秒几格、cell 现在站在第几格、arrive 到格事件名
// cells - 目标表：格子列表（从 1 开始）
// rect  - 矩形（像素），每帧按当前位置改写
// 返回 { update(dt) }
function create(row, cells, rect) {
  var cursor = followPath.create(row.path, cells, row.cell);
  var cellPx = cells.length ? cells[0].rect.w : 0;

  // 脚的位置：横向取矩形中点，纵向取底边
  var fx = rect.x + rect.w / 2;
  var fy = rect.y + rect.h;

  // 走一步
  // dt - 距上一帧的毫秒数
  function update(dt) {
    // 目标点走 footPoint：和站着的初始位置是同一个落点，来回不跳
    var to = footPoint.of(cursor.target(), row.drop);
    var distance = row.speed * cellPx * dt / 1000;

    var moved = moveTo.step({ x: fx, y: fy }, to, distance);
    fx = moved.x;
    fy = moved.y;

    // 落点即到格：把这一格的编号写出来（这一帧），目标换成下一个
    if (moved.arrived) state.arrivedCell = cursor.advance();

    rect.x = fx - rect.w / 2;
    rect.y = fy - rect.h;
  }

  return { update: update };
}

module.exports = {
  create: create,
};
