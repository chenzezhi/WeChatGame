'use strict';

/* ==================== 功能 ====================
 * 键值对文本 → 对象
 *
 * 一行一个 名字 = 值，读成对象。
 * 只管转换，不判断内容：这个名字该不该存在、值合不合法，全都不管。
 * 用途不管：当别名表、当状态管理、当配置，都行。
 * ==============================================*/

/* ==================== 用法 ====================
 * var textToObject = require('./textToObject.js');
 *
 * 输入（键值对文本，一行一条，# 开头是注释）
 *     # 别名表
 *     t1 = mapTree1
 *     t2 = propSpin
 *     bgmVolume = 0.6
 *
 * 输出（对象）
 *     { t1: 'mapTree1', t2: 'propSpin', bgmVolume: '0.6' }
 *
 * 取值
 *     obj.t1        → 'mapTree1'
 * ==============================================*/

/* ==================== 格式约定 ====================
 * 一行一条   名字 = 值
 * 分隔符     第一个 = 是分隔点，后面的 = 属于值
 * 空格       名字和值两边的空格会被去掉，值中间的空格保留
 * 注释       整行以 # 开头（行首可以有空格）
 * 空行       忽略
 * 没写 =     整行当名字，值为空字符串
 * 重名       后面的覆盖前面的
 * ==============================================*/

// 读键值对文件并转成对象
// path - 文件路径，字符串，例如 'data/alias.tsv'
// 返回 对象，例如 { t1: 'mapTree1' }
function load(path) {
  return parse(readText(path));
}

// 把键值对文本转成对象（不读文件时用这个）
// text - 文本，字符串，形如 't1 = mapTree1\nbgmVolume = 0.6'
// 返回 对象，形如 { t1: 'mapTree1', bgmVolume: '0.6' }
function parse(text) {
  var out = {};
  var lines = String(text).split(/\r?\n/);

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();

    // 空行和注释行：跳过
    if (!line || line.charAt(0) === '#') continue;

    var at = line.indexOf('=');

    // 没有等号：整行当名字，值为空
    if (at < 0) {
      out[line] = '';
      continue;
    }

    var name = line.slice(0, at).trim();
    var value = line.slice(at + 1).trim();

    // 空名字无法当键，跳过
    if (!name) continue;

    out[name] = value;
  }

  return out;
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
