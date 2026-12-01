'use strict';

/* 规则：require 指向的文件必须存在 */

module.exports = function (ctx) {
  const out = [];

  for (const file of Object.keys(ctx.files)) {
    const re = /require\('([^']+)'\)/g;
    let m;

    while ((m = re.exec(ctx.files[file]))) {
      const r = ctx.resolve(file, m[1]);
      if (r && !r.exists) {
        out.push({ file: file, msg: "引用了不存在的文件：" + m[1] });
      }
    }
  }

  return out;
};
