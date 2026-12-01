'use strict';

/* ==================== 功能 ====================
 * 错误屏 —— 启动失败时把原因画在屏幕上。
 *
 * 没有它，玩家只能看微信启动页一直转圈，完全不知道出了什么事。
 * ==============================================*/

// 把错误画到屏幕
// error - 错误对象，优先显示调用栈
function show(error) {
  var msg = (error && (error.stack || error.message)) || String(error);
  console.error('[boot] 启动失败：' + msg);

  // 待实现：
  // 1 取屏幕尺寸，按 dpr 建画布
  // 2 铺深红底 + 亮红字，等宽字体
  // 3 逐行写，最多 26 行、每行 42 字
}

module.exports = { show: show };
