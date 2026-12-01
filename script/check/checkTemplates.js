'use strict';

/* ==================== 功能 ====================
 * 检查数据表的字段名和类型，有没有在模板里登记过
 *
 * 模板 config/templates.txt 是唯一的"字段登记处"。
 * 表里写了没登记的字段 → 那个值会被静默忽略（拼错 w 成 W 的经典事故）。
 * 类型写了没登记的值 → 那个对象会静默消失（没有默认值兜底）。
 *
 * 纯读文件，不启动游戏。
 * ==============================================*/

/* ==================== 约定 ====================
 * 只查"登没登记"，不查值合不合法（那是别的检查器的事）
 * 类型 / 名字 是结构列，天生允许，不用登记
 * 模板里 类型 列写 * 的行是公共字段
 * 表读不到就跳过，不报错：文件在不在是 checkFixed 的事
 * ==============================================*/

const fs = require('fs');
const path = require('path');

const TEMPLATE = 'config/templates.txt';
const OBJECT_DIR = 'config/objects';
const OBJECT_LIST = 'config/objects/list.txt';

// 结构性列：不参与模板登记
const BUILTIN = ['类型', '名字'];

// 读文本；读不到返回 null
function read(root, rel) {
  try {
    return fs.readFileSync(path.join(root, rel), 'utf8');
  } catch (e) {
    return null;
  }
}

module.exports = function (ctx) {
  const out = [];

  const tplText = read(ctx.root, TEMPLATE);
  const listText = read(ctx.root, OBJECT_LIST);
  if (!tplText || !listText) return out;

  const textToRows = require(path.join(ctx.root, 'public/support/textToRows.js'));

  // ── 模板里登记了什么
  const types = {};
  const fields = {};

  const tplRows = textToRows.parse(tplText);
  for (let i = 1; i < tplRows.length; i++) {
    const r = tplRows[i];
    if (!r || !r[0] || !r[1]) continue;

    types[r[0]] = true;     // 包括 *，它是公共字段那一组
    fields[r[1]] = true;
  }

  // ── 逐张表检查
  const listRows = textToRows.parse(listText);

  for (let i = 1; i < listRows.length; i++) {
    const row = listRows[i];
    const table = row && row[0] ? String(row[0]).trim() : '';
    if (!table) continue;

    const rel = OBJECT_DIR + '/' + table + '.txt';
    const txt = read(ctx.root, rel);
    if (!txt) continue;      // 文件不存在交给 checkFixed

    const rows = textToRows.parse(txt);
    const header = rows[0] || [];

    // 列数对不上：多半是用空格分列了（分隔符是制表符，空格不算）
    for (let r = 1; r < rows.length; r++) {
      const n = rows[r] ? rows[r].length : 0;
      if (n === header.length) continue;

      out.push({
        file: rel,
        msg: '第 ' + r + ' 行有 ' + n + ' 个值，表头是 ' + header.length +
          ' 列（分隔符是空白：多半是某个值里带了空格）',
      });
    }

    // 表头里的列名，除了结构列，都必须在模板里登记过
    for (let c = 0; c < header.length; c++) {
      const col = header[c];
      if (!col) continue;
      if (BUILTIN.indexOf(col) >= 0) continue;
      if (fields[col]) continue;

      out.push({
        file: rel,
        msg: '列名「' + col + '」没在 ' + TEMPLATE + ' 里登记，这个值会被忽略',
      });
    }

    // 每行的 类型 值，必须在模板里登记过
    const iType = header.indexOf('类型');
    if (iType < 0) {
      out.push({ file: rel, msg: '缺「类型」列：没有类型就选不到模板' });
      continue;
    }

    for (let r = 1; r < rows.length; r++) {
      const v = rows[r] ? String(rows[r][iType] || '').trim() : '';
      if (!v) continue;
      if (types[v]) continue;

      out.push({
        file: rel,
        msg: '类型「' + v + '」没在 ' + TEMPLATE + ' 里登记，这个对象会没有默认值',
      });
    }
  }

  // ── 对象表（.js）：直接是对象数组，没有"列"的概念，只查键名和类型
  let objTables = null;
  try {
    objTables = require(path.join(ctx.root, 'config/objects/index.js'));
  } catch (e) {
    objTables = null;
  }

  if (objTables) {
    const rel = 'config/objects/index.js';

    for (const name of Object.keys(objTables)) {
      const list = objTables[name] || [];

      list.forEach((o, i) => {
        if (!o || typeof o !== 'object') {
          out.push({ file: rel, msg: name + ' 第 ' + (i + 1) + ' 项不是对象' });
          return;
        }

        for (const k of Object.keys(o)) {
          if (BUILTIN.indexOf(k) >= 0) continue;
          if (fields[k]) continue;

          out.push({
            file: rel,
            msg: name + ' 第 ' + (i + 1) + ' 项的键「' + k + '」没在 ' + TEMPLATE + ' 里登记',
          });
        }

        const t = String(o['类型'] || '').trim();
        if (t && !types[t]) {
          out.push({
            file: rel,
            msg: name + ' 第 ' + (i + 1) + ' 项的 类型「' + t + '」没在 ' + TEMPLATE + ' 里登记',
          });
        }
      });
    }
  }

  return out;
};
