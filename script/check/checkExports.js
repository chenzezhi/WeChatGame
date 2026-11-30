'use strict';

/* 规则：模块导出对象时，不能当函数调；用到的成员必须真的导出 */

module.exports = function (ctx) {
  const out = [];

  for (const file of Object.keys(ctx.files)) {
    const code = ctx.files[file];
    const scan = ctx.scan[file];
    const re = /var\s+([A-Za-z_$][\w$]*)\s*=\s*require\('([^']+)'\)\s*;/g;
    let m;

    while ((m = re.exec(code))) {
      const name = m[1];
      const r = ctx.resolve(file, m[2]);
      if (!r || !r.exists) continue;
      if (r.rel === file) continue;

      const ex = ctx.exportsOf(r.rel);
      if (!ex || ex.kind !== 'object') continue;

      // 当函数调
      if (new RegExp('\\b' + name + '\\s*\\(').test(scan)) {
        out.push({
          file: file,
          msg: name + ' 是模块对象，却被当函数调用（应写成 ' + name + '.xxx）',
        });
      }

      // 用了不存在的成员
      const rx = new RegExp('\\b' + name + '\\.([A-Za-z_$][\\w$]*)', 'g');
      let u;
      while ((u = rx.exec(scan))) {
        if (!ex.keys.includes(u[1])) {
          out.push({
            file: file,
            msg: name + '.' + u[1] + ' 不存在（' + r.rel + ' 只导出 ' + ex.keys.join(', ') + '）',
          });
        }
      }
    }
  }

  return out;
};
