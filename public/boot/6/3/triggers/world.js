'use strict';

/* ==================== 功能 ====================
 * 环境变量（每帧一份）—— 触发表里「每帧」那些条件能拿到的数据。
 *
 * 怎么用：var scope = world.scopeOf();  condExpr.calc('wave.left === 0', scope)
 * 约定：只读数，不改状态；加一个能比较的数据 = 这里加一个字段 + 表头注释里写上。
 * ==============================================*/

var state = require('../parts/state.js');

// 现在这一帧的环境
// 返回 { wave: { no, left }, monsters: { alive }, player: { cell } }
function scopeOf() {
  var alive = 0;

  for (var i = 0; i < state.monsters.length; i++) {
    if (!state.monsters[i].dead) alive++;
  }

  return {
    wave: { no: state.waveNo, left: state.spawnLeft },
    monsters: { alive: alive },
    player: { cell: state.arrivedCell },
  };
}

module.exports = {
  scopeOf: scopeOf,
};
