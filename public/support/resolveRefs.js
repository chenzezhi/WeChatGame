'use strict';

/* ==================== 功能 ====================
 * 引用求值 —— 把以 = 开头的字段按算式算成数字（组内/跨组引用）。
 *
 * 怎么用：resolveRefs.run(groups);   groups 是"一组的行"的数组
 * 约定：现在给四个变量
 *         n     这一组里的第几行（从 1 开始）  '=0.138 + (n - 1) * (self.w + 0.037)'
 *         self  当前这一行（取自己别的字段）   self.w
 *         prev  同一组的上一行               '=prev.x + prev.w + 0.037'
 *         slot  同 slot 的卡牌行（role: icon）  '=slot.x + 0.045'
 *       组内按行序求值（上一行算完才轮到下一行）；
 *       找不到变量/字段直接报错，不猜。
 * ==============================================*/

var expr = require('./expr.js');

// 求一圈
// groups - [[行, 行…], …]；原地改，也返回它
function run(groups) {
  var anchor = {};   // slot → 卡牌行（role: icon）
  var g;
  var i;

  // 先把所有组的 slot 锚点找出来（跨组引用要用）
  for (g = 0; g < groups.length; g++) {
    for (i = 0; i < groups[g].length; i++) {
      var a = groups[g][i];

      if (a.role === 'icon' && a.slot !== undefined) anchor[a.slot] = a;
    }
  }

  for (g = 0; g < groups.length; g++) {
    var prev = null;

    for (i = 0; i < groups[g].length; i++) {
      var row = groups[g][i];
      var scope = { n: i + 1, self: row, prev: prev, slot: anchor[row.slot] };
      var k;

      for (k in row) {
        if (typeof row[k] === 'string' && row[k].charAt(0) === '=') row[k] = expr.calc(row[k], scope);
      }

      prev = row;
    }
  }

  return groups;
}

module.exports = {
  run: run,
};
