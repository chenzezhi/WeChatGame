'use strict';

/* ==================== 功能 ====================
 * 路线游标 —— 沿一串目标编号往下走，到了就换下一个，走完回到第一个。
 *
 * 怎么用：var c = followPath.create([1, 2, 3], cells, 1);
 *         var rect = c.target();     当前目标那块矩形
 *         var n = c.advance();       到了：返回这一格的编号，目标换成下一个
 * 约定：编号从 1 开始，cells[编号 - 1] 就是那块矩形；
 *       startCell 在路线里就从它的下一格开始，不在就从路线头开始。
 * ==============================================*/

// 造一个路线游标
// path      - 目标编号数组，走完最后一个回到第一个
// cells     - 目标表：[{ rect }]，从 1 开始
// startCell - 现在站在第几格；可以不写
function create(path, cells, startCell) {
  var at = 0;
  var start = path.indexOf(startCell);

  if (start >= 0) at = (start + 1) % path.length;

  return {
    // 当前目标那块矩形；编号越界直接报错
    target: function () {
      var n = path[at];
      var cell = cells[n - 1];

      if (!cell) throw new Error('[followPath] cell out of range: ' + n);

      return cell.rect;
    },

    // 到了：返回这一格的编号，目标换成下一个
    advance: function () {
      var n = path[at];
      at = (at + 1) % path.length;
      return n;
    },
  };
}

module.exports = {
  create: create,
};
