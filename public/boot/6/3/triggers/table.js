'use strict';

/* ==================== 功能 ====================
 * 触发表 —— 什么条件成立就发哪个事件；按「触发源」分组，一行一条。
 *
 * 怎么用：triggers/index.js 读它；改条件只改这一行。
 * 约定：when = 条件（support/condExpr.js 的小算式，比较环境变量）；
 *       emit = 事件名；arg = 事件参数（算式，可省）。
 *       源分两种：
 *         frame  每帧比一次（不成立 → 成立 那一下发），环境变量见 triggers/world.js
 *         touch  触摸回调那一刻比一次，环境变量是 touch（phase / tap / name / x / y，见 bindTouch.js）
 *       手写调用（如 sound.play）不走这张表。
 * ==============================================*/

module.exports = {
  // 每帧：环境变量 wave / monsters / player
  frame: [
    { when: 'player.cell > 0', emit: 'player.arrive', arg: 'player.cell' },
    { when: 'wave.no > 0 && wave.left === 0 && monsters.alive === 0', emit: 'wave.clear', arg: 'wave.no' },
  ],

  // 触摸回调：环境变量 touch = { phase, tap, name, x, y }
  touch: [
    { when: "touch.phase === 'down' && touch.name", emit: 'touch.down', arg: 'touch' },
    { when: "touch.phase === 'move'", emit: 'touch.move', arg: 'touch' },
    { when: "touch.phase === 'up'", emit: 'touch.up', arg: 'touch' },
    { when: "touch.phase === 'up' && touch.tap", emit: 'touch.tap', arg: 'touch' },
  ],
};
