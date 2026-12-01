'use strict';

/* ==================== 功能 ====================
 * 每帧推进登记表 —— 谁有东西要随时间动，就来登记一个函数。
 *
 * 不认识内容：只按注册顺序把 dt 发下去。
 * createObjects 的 scene.update 每帧调 run(dt)。
 * ==============================================*/

var list = [];

// 登记一个每帧要跑的
// fn - function (dt){}，dt 是毫秒
function on(fn) {
  if (typeof fn === 'function') list.push(fn);
}

// 跑一帧；一个出错不连累别的
function run(dt) {
  for (var i = 0; i < list.length; i++) {
    try {
      list[i](dt);
    } catch (e) {
      console.error('[tick] 每帧函数出错：' + ((e && e.message) || e));
    }
  }
}

module.exports = {
  on: on,
  run: run,
};
