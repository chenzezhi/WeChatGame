'use strict';

/* ==================== 功能 ====================
 * 登记表 —— 产出方放进来，使用方自己取，模块之间不互相引用。
 *
 * 只存对象，不判断、不创建、不销毁。
 * ==============================================*/

var store = {};   // 登记项：name -> 对象

// 产出方登记
// name  - 登记名，比如 'stage' 'ctx' 'scene'
// value - 任意对象
function set(name, value) {
  store[name] = value;
}

// 使用方自取
// name - 登记名
// 返回对象；没有则返回 null
function get(name) {
  return store[name] === undefined ? null : store[name];
}

module.exports = { set: set, get: get };
