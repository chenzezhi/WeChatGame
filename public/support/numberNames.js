'use strict';

/* ==================== 功能 ====================
 * 编号 —— 把 * 按"这一组里的第几行"换成序号（从 1 开始）。
 *
 * 怎么用：numberNames.fill(rows);   rows 是一组的完整行
 * 约定：值就等于 '*' → 换成数字（slot: '*' → 1 / 2 / 3，用来做序号类字段）
 *       字符串里有 * → 换成文字（name: 'card*' → card1 / card2 / card3）
 *       只认行号，不认识名字、不认识数据是干什么用的。
 * ==============================================*/

// 补编号
// rows - 一组的行（已经展开过公共字段）
// 返回 同一个数组（原地改）
function fill(rows) {
  if (!rows) return rows;

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];

    for (var k in row) {
      var v = row[k];
      if (typeof v !== 'string' || v.indexOf('*') < 0) continue;

      // 以 = 开头的是算式，里面的 * 是乘号，不归编号管
      if (v.charAt(0) === '=') continue;

      // 整个值就是 * → 数字序号
      if (v === '*') {
        row[k] = i + 1;
        continue;
      }

      // 字符串里夹着 * → 文字替换
      row[k] = v.replace(/\*/g, i + 1);
    }
  }

  return rows;
}

module.exports = {
  fill: fill,
};
