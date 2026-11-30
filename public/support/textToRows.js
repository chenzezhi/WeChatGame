'use strict';

/* ==================== 功能 ====================
 * 文本 → 二维数组
 *
 * 第 0 行是表头，其余是数据行，每个格子是字符串。
 * 不生成对象：一千行就是一千个数组，不是一千个对象。
 * 只管切分，不判断内容。
 * ==============================================*/

/* ==================== 用法 ====================
 * var textToRows = require('./textToRows.js');
 *
 * 输入（文本，空格分列，表头写在 # 注释行里）
 *     # 名字 素材 伤害
 *     弓箭   t1   8
 *     旋刃   t2   5
 *
 * 输出（二维数组，第 0 行固定是表头）
 *     [ ['名字','素材','伤害'],
 *       ['弓箭','t1','8'],
 *       ['旋刃','t2','5'] ]
 *
 * 取字段：先查一次列号，之后按下标取
 *     var iDmg = rows[0].indexOf('伤害');
 *     rows[1][iDmg]        → '8'
 * ==============================================*/

/* ==================== 格式约定 ====================
 * 分隔符   一个及以上空格都算分列，行首行尾的空格不算
 * 表头     注释行（# 开头）里的第一条，放到第 0 行
 * 注释     其余 # 开头的行，整行忽略
 * 空行     忽略
 * 值内空格 不允许，需要空格的地方用别名
 * 补空     某行短于表头时补空字符串，保证每行宽度一致
 * ==============================================*/

// 读表格文件并切成二维数组
// path - 文件路径，字符串，例如 'data/weapon/weapons.tsv'
// 返回 二维数组，第 0 行是表头
function load(path) {
  return parse(readText(path));
}

// 把表格文本切成二维数组（不读文件时用这个）
// text - 表格全文，字符串，形如 '# 名字 伤害\n弓箭 8'
// 返回 二维数组，第 0 行是表头
//      输入 '# 名字 伤害\n弓箭 8\n旋刃 5'
//      输出 [ ['名字','伤害'], ['弓箭','8'], ['旋刃','5'] ]
function parse(text) {
  var header = [];
  var out = [];
  var lines = String(text).split(/\r?\n/);

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];

    // 空行：忽略
    if (!line.trim()) continue;

    // 注释行：第一条当表头，其余整行忽略
    if (line.charAt(0) === '#') {
      if (!header.length) header = cut(line.slice(1));
      continue;
    }

    // 数据行：切成值数组
    out.push(cut(line));
  }

  // 第 0 行固定是表头
  out.unshift(header);

  // 短行补空，保证每行宽度和表头一致
  pad(out, header.length);
  console.log(out);
  return out;
}

// 把一行文本按空格切成值数组
// line - 一行文本，字符串，例如 '弓箭   8   600'
// 返回 值数组，例如 ['弓箭','8','600']；连续多个空格只算一个分隔
function cut(line) {
  var body = String(line).trim();
  if (!body) return [];
  return body.split(/[ \t]+/);
}

// 给所有行补空，让宽度都等于表头宽度
// rows  - 二维数组，第 0 行是表头，例如 [['a','b'],['1']]
// width - 目标宽度，单位 列，例如 2
// 结果原地修改：[['a','b'],['1','']]
function pad(rows, width) {
  if (!width) return;

  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    while (row.length < width) row.push('');
  }
}

// 读文件内容
// path - 文件路径，字符串
// 返回 文件全文，字符串
function readText(path) {
  var fs = wx.getFileSystemManager();
  return fs.readFileSync(path, 'utf8');
}

module.exports = {
  load: load,
  parse: parse,
};
