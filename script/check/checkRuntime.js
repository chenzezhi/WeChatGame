'use strict';

/* 规则：runtime.get 的 key，必须有人 set 过 */

module.exports = function (ctx) {
  const out = [];
  const sets = {};
  const gets = {};   // key → 第一个取它的文件

  for (const file of Object.keys(ctx.files)) {
    const code = ctx.files[file];
    let m;

    const rset = /runtime\.set\('([^']+)'/g;
    while ((m = rset.exec(code))) sets[m[1]] = true;

    const rget = /runtime\.get\('([^']+)'\)/g;
    while ((m = rget.exec(code))) {
      if (!gets[m[1]]) gets[m[1]] = file;
    }
  }

  for (const key of Object.keys(gets)) {
    if (!sets[key]) {
      out.push({ file: gets[key], msg: "取了 '" + key + "'，但全项目没人 set 过" });
    }
  }

  return out;
};
