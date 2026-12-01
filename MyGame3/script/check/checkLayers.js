'use strict';

/* 规则：用到的层号必须在 renderQueue 的 LAYER 里存在 */

module.exports = function (ctx) {
  const out = [];
  const src = ctx.files['public/support/renderQueue.js'];
  if (!src) return out;

  // 从 LAYER = { ... } 里取层名
  const block = src.match(/var LAYER = \{([\s\S]*?)\n\};/);
  const layers = [];
  if (block) {
    block[1].replace(/([A-Za-z_$][\w$]*)\s*:/g, (all, k) => { layers.push(k); return all; });
  }

  for (const file of Object.keys(ctx.files)) {
    const rx = /\bLAYER\.([A-Za-z_$][\w$]*)/g;
    let u;

    while ((u = rx.exec(ctx.scan[file]))) {
      if (!layers.includes(u[1])) {
        out.push({
          file: file,
          msg: 'LAYER.' + u[1] + ' 不存在（现有：' + layers.join(', ') + '）',
        });
      }
    }
  }

  return out;
};
