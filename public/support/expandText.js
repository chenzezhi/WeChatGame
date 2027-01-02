'use strict';

/* ==================== 功能 ====================
 * 文本装配 —— 把 {{名字}} 换成片段库里那段文本；片段里还能有 {{…}}，一路换到底。
 *
 * 怎么用：var fill = expandText.create({ a: '2', b: '{{a}} + 1' });
 *        fill.expand('x = {{b}}');   → 'x = 2 + 1'
 *        fill.trace('x = {{b}}');    → ['x = {{b}}', 'x = {{a}} + 1', 'x = 2 + 1']
 * 约定：只做固定替换，不认识内容（文本 / 表 / 代码都行）；
 *       占位符写 {{名字}}，名字两边可以有空格；
 *       找不到片段 / 绕回自己（环）→ 直接报错并指出是谁。
 * ==============================================*/

var HOLE = /\{\{\s*([^{}]+?)\s*\}\}/g;

// 造一个装配器
// fragments - 片段库：名字 → 文本
function create(fragments) {
  var lib = fragments || {};

  // 换一轮：把这段里的 {{名字}} 全替掉
  // 返回 { text, hit }：hit = 这一轮有没有动过
  function pass(text) {
    var hit = false;

    var out = text.replace(HOLE, function (whole, name) {
      if (!Object.prototype.hasOwnProperty.call(lib, name)) {
        throw new Error('[expandText] no fragment: ' + name);
      }

      hit = true;
      return lib[name];
    });

    return { text: out, hit: hit };
  }

  // 一路换到底，记下每一层：第 0 层是原文，最后一层是最完整的
  // text - 要展开的文本；返回 [文本, 文本, …]
  function trace(text) {
    var layers = [String(text)];
    var cur = layers[0];

    for (var round = 0; round < 100; round++) {
      var step = pass(cur);
      if (!step.hit) return layers;

      layers.push(step.text);
      cur = step.text;
    }

    throw new Error('[expandText] too deep (cycle?): ' + cur.slice(0, 60));
  }

  // 展开成最终文本
  // text - 要展开的文本；返回 最终文本
  function expand(text) {
    var layers = trace(text);
    return layers[layers.length - 1];
  }

  return {
    expand: expand,
    trace: trace,
  };
}

module.exports = {
  create: create,
};
