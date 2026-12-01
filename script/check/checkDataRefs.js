'use strict';

/* ==================== 功能 ====================
 * 检查数据表之间的引用是否成立
 *
 * 数据表里写着"图 = shopBg"、"父 = shop"这种名字，
 * 名字指向的东西必须真的存在，否则运行时才发现，要扫码重跑。
 *
 * 纯读文件，不启动游戏、不需要真机。
 * ==============================================*/

/* ==================== 约定 ====================
 * 只查"引用成不成立"，不查值合不合法（那是别的检查器的事）
 * 引用写空或写 - 表示"没有"，跳过
 * 表读不到就整个跳过，不报错：表不存在是 checkFixed 的事
 * 复用运行时同一套解析工具，保证"检查的"和"跑的"是同一套规则
 * ==============================================*/

const fs = require('fs');
const path = require('path');

const OBJECTS = 'config/objects.txt';
const ASSETS = 'config/assets.txt';
const ALIAS = 'config/alias.txt';

// 读一张表 → 对象数组；读不到返回 null
// root  - 项目根
// rel   - 项目相对路径
// alias - 别名表，管道最前面那一层，必须和运行时一致
function readTable(root, rel, alias) {
  let txt;
  try {
    txt = fs.readFileSync(path.join(root, rel), 'utf8');
  } catch (e) {
    return null;
  }

  // 用运行时那几个工具，规则只有一份
  const textToRows = require(path.join(root, 'public/support/textToRows.js'));
  const tableToObjects = require(path.join(root, 'public/support/tableToObjects.js'));
  const expandRows = require(path.join(root, 'public/support/expandRows.js'));
  const expandAlias = require(path.join(root, 'public/support/expandAlias.js'));

  const rows = textToRows.parse(txt);
  expandAlias(rows, alias);

  return tableToObjects.toObjects(expandRows.expand(rows));
}

// 读别名表；读不到就是空表
function readAlias(root) {
  try {
    const textToObject = require(path.join(root, 'public/support/textToObject.js'));
    return textToObject.parse(fs.readFileSync(path.join(root, ALIAS), 'utf8'));
  } catch (e) {
    return {};
  }
}

// 从一行数据里取某个字段，去掉首尾空格
function field(o, name) {
  const v = o[name];
  return v === undefined || v === null ? '' : String(v).trim();
}

module.exports = function (ctx) {
  const out = [];

  const alias = readAlias(ctx.root);
  const objects = readTable(ctx.root, OBJECTS, alias);
  const assets = readTable(ctx.root, ASSETS, alias);

  // 表都没有就不用查了
  if (!objects || !assets) return out;

  // 两张表的"名字"集合
  const assetNames = {};
  for (const a of assets) assetNames[field(a, '名字')] = true;

  const objectNames = {};
  for (const o of objects) objectNames[field(o, '名称')] = true;

  for (const o of objects) {
    const name = field(o, '名称');

    // 图：必须指向素材表里的一个名字
    const img = field(o, '图');
    if (img && img !== '-' && !assetNames[img]) {
      out.push({
        file: OBJECTS,
        msg: name + ' 的 图「' + img + '」在 ' + ASSETS + ' 里没有',
      });
    }

    // 父：必须指向同一张表里的另一个对象
    const parent = field(o, '父');
    if (parent && parent !== '-' && !objectNames[parent]) {
      out.push({
        file: OBJECTS,
        msg: name + ' 的 父「' + parent + '」在 ' + OBJECTS + ' 里不存在',
      });
    }
  }

  return out;
};
