'use strict';

/* ==================== 功能 ====================
 * 路径 → 文本。只读文件，不做任何解析。
 *
 * 想读表格用 textToRows，想读键值对用 textToObject，
 * 只需要原文的时候用它。
 * ==============================================*/

/* ==================== 用法 ====================
 * var readText = require('./readText.js');
 * var text = readText.load('config/alias.txt');
 * ==============================================*/

/* ==================== 约定 ====================
 * 一律按 utf8 读
 * 读不到就抛错：要不要兜底由调用方决定
 * ==============================================*/

// 读文件全文
// path - 包内相对路径，字符串
// 返回 文件全文，字符串
function load(path) {
  var fs = wx.getFileSystemManager();
  return fs.readFileSync(path, 'utf8');
}

module.exports = {
  load: load,
};
