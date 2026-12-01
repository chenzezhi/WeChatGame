'use strict';

/* ==================== 功能 ====================
 * 钩子 —— 一个事件名，一份回调名单，触发时逐个喊。
 *
 * 触发方只管"发生了这件事"，不知道谁会响应；
 * 响应方只管"我关心这件事"，不知道是谁触发的。
 * 两边不认识，以后加反应只注册，不改触发方。
 * ==============================================*/

/* ==================== 用法 ====================
 * var hooks = require('./hooks.js');
 *
 * 注册（可以注册多个，按注册先后调用）
 *     hooks.on('到达格子', function (n) { … });
 *
 * 触发
 *     hooks.emit('到达格子', 5);
 * ==============================================*/

/* ==================== 约定 ====================
 * 只存函数，不判断该不该调
 * 一个回调出错不连累其它的：单独 try/catch，记日志继续
 * 不提供 off：暂时用不上，真需要再加
 * 事件名是本项目的约定，集中写在文档里，不许随手起名
 * ==============================================*/

// 名单表：事件名 → [函数]
var map = {};

// 注册一个回调
// name - 事件名，字符串
// fn   - function (参数){}
function on(name, fn) {
  if (!name || typeof fn !== 'function') return;
  if (!map[name]) map[name] = [];
  map[name].push(fn);
}

// 触发一个事件
// name - 事件名，字符串
// arg  - 传给回调的参数，可省略
function emit(name, arg) {
  var list = map[name];
  if (!list) return;

  for (var i = 0; i < list.length; i++) {
    try {
      list[i](arg);
    } catch (e) {
      console.error('[hooks] ' + name + ' 的回调出错：' + ((e && e.message) || e));
    }
  }
}

module.exports = {
  on: on,
  emit: emit,
};
