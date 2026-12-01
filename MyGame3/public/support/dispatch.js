'use strict';

/* ==================== 功能 ====================
 * 分发器 —— 按标记把东西交给登记过的人。
 *
 * 它不知道 a 是商店还是怪物，只知道"有人登记过 a"。
 * 谁想接，自己用 register 报名；名单不在它手里。
 * ==============================================*/

/* ==================== 用法 ====================
 * var dispatch = require('./dispatch.js');
 *
 * 报名（每个类型一个文件，自己登记自己）
 *     dispatch.register('shop', function (obj, ctx) { … });
 *
 * 分发
 *     dispatch.run('shop', obj, ctx);
 * ==============================================*/

/* ==================== 约定 ====================
 * 只做"标记 → 函数"的一对一转发，不判断、不解释、不认识业务
 * 同一个标记重复登记：后面的覆盖前面的
 * 没人登记的标记：打一条警告就跳过，不抛错
 * 不提供 unregister：暂时用不上
 * ==============================================*/

// 登记表：标记 → 处理函数
var handlers = {};

// 谁想接，自己报名
// tag - 标记，字符串，跟数据表里的类型列一致
// fn  - function (obj, ctx){}
function register(tag, fn) {
  if (!tag || typeof fn !== 'function') return;
  handlers[tag] = fn;
}

// 按标记分发
// tag - 标记，字符串
// obj - 要处理的对象
// ctx - 上下文（工具和数据都从这进，处理函数不用自己 import）
function run(tag, obj, ctx) {
  var fn = handlers[tag];

  if (!fn) {
    console.warn('[dispatch] 没人接这个标记：' + tag);
    return;
  }

  fn(obj, ctx);
}

// 这个标记有没有人接
// 用途：让上游知道"这类东西归不归界面管"，不用自己去记一份名单
// tag - 标记，字符串
// 返回 true / false
function has(tag) {
  return Object.prototype.hasOwnProperty.call(handlers, tag);
}

module.exports = {
  register: register,
  run: run,
  has: has,
};
