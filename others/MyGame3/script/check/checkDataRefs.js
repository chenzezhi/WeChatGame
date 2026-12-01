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

const OBJECT_DIR = 'config/objects';
const OBJECT_LIST = 'config/objects/list.txt';
const ALIAS = 'config/alias.txt';

// 哪些类型算"素材"：它们的 名字 可以被 图 引用
const ASSET_TYPES = ['image', 'audio'];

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

// 按 list.txt 把多张对象表读出来拼在一起
// 和运行时走同一套：别名 → 展开 → 转对象
function readObjectTables(root, alias) {
  let all = [];
  let list;

  try {
    list = fs.readFileSync(path.join(root, OBJECT_LIST), 'utf8');
  } catch (e) {
    return null;
  }

  const textToRows = require(path.join(root, 'public/support/textToRows.js'));
  const rows = textToRows.parse(list);

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const name = row && row[0] ? String(row[0]).trim() : '';
    if (!name) continue;

    const part = readTable(root, OBJECT_DIR + '/' + name + '.txt', alias);
    if (part) all = all.concat(part);
  }

  return all;
}

module.exports = function (ctx) {
  const out = [];

  const alias = readAlias(ctx.root);
  const objects = readObjectTables(ctx.root, alias);

  // 表读不到就不用查了
  if (!objects) return out;

  // 对象表（.js）也一起查：它们本来就是对象数组，直接并进来
  let objTables = null;
  try {
    objTables = require(path.join(ctx.root, 'config/objects/index.js'));
  } catch (e) {
    objTables = null;
  }

  if (objTables) {
    for (const name of Object.keys(objTables)) {
      const list = objTables[name] || [];
      for (const o of list) if (o) objects.push(o);
    }
  }

  // 素材名：类型是 image / audio 的那些对象的 名字
  const assetNames = {};
  for (const a of objects) {
    if (ASSET_TYPES.indexOf(field(a, '类型')) < 0) continue;
    assetNames[field(a, '名字')] = true;
  }

  // 所有对象的名字，供 父 引用
  const objectNames = {};
  for (const o of objects) objectNames[field(o, '名字')] = true;

  for (const o of objects) {
    const name = field(o, '名字');

    // 图：必须指向素材表里的一个名字
    const img = field(o, '图');
    if (img && img !== '-' && !assetNames[img]) {
      out.push({
        file: OBJECT_DIR,
        msg: name + ' 的 图「' + img + '」没有对应的素材（类型 image / audio 的行）',
      });
    }

    // 父：必须指向登记过的表里的另一个对象（跨文件也算）
    const parent = field(o, '父');
    if (parent && parent !== '-' && !objectNames[parent]) {
      out.push({
        file: OBJECT_DIR,
        msg: name + ' 的 父「' + parent + '」在所有对象表里都不存在',
      });
    }
  }

  return out;
};
