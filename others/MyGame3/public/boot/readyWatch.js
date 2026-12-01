'use strict';

/* ==================== 功能 ====================
 * 就绪监视 —— 记录"谁就绪了"，并在就绪时放行等待者。
 *
 * 只记状态和放行，不做调度、不做超时。
 * ==============================================*/

var state = {};   // 已经就绪的：key -> true
var waits = {};   // 还没就绪时排队的回调：key -> [函数]

// 标记某样东西就绪，并立刻触发等它的人
// key - 就绪项名字，比如 'files' 'assets' 'scene'
function mark(key) {
  if (state[key]) return;
  state[key] = true;

  var list = waits[key] || [];
  waits[key] = [];
  for (var i = 0; i < list.length; i++) list[i]();
}

// 问某样东西是否已就绪
// key - 就绪项名字
// 返回 true / false
function isReady(key) {
  return !!state[key];
}

// 等某样东西就绪
// key - 就绪项名字
// cb  - 就绪时执行；已经就绪则立刻执行
function onReady(key, cb) {
  if (state[key]) { cb(); return; }
  if (!waits[key]) waits[key] = [];
  waits[key].push(cb);
}

module.exports = { mark: mark, isReady: isReady, onReady: onReady };
