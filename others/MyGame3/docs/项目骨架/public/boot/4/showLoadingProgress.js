'use strict';

/* ==================== 功能 ====================
 * 第 4 步 显示加载进度 —— 让玩家在下载时有反馈。
 *
 * 文案和样式都写死，不做配置。只在进度变化时重画，不是每帧画。
 * ==============================================*/

var runtime = require('../../support/runtime.js');

var TEXT = '资源加载中';                   // 正常态文案
var TEXT_NET = '网络异常，请检查网络';      // 网络类失败文案
var TEXT_UNKNOWN = '未知错误，请退出重进';  // 其它失败文案

// 判断错误是不是网络问题
// errMsg - 平台返回的原始错误文本
// 返回 true 表示网络类
function isNetError(errMsg) {
  return /timeout|network|request:fail/i.test(String(errMsg || ''));
}

// 取失败时给玩家看的那句话
// errMsg - 平台返回的原始错误文本
// 返回一句人话，不含技术词
function failText(errMsg) {
  return isNetError(errMsg) ? TEXT_NET : TEXT_UNKNOWN;
}

// 画一帧加载界面
// percent - 进度 0~100
// errMsg  - 有值表示失败态，界面只显示 failText 的结果
function draw(percent, errMsg) {
  var ctx = runtime.get('ctx');
  if (!ctx) return;

  // 待实现：
  // 1 铺底色盖住整屏
  // 2 居中写文案（失败态换成 failText）
  // 3 正常态画进度条和百分比数字
}

module.exports = { draw: draw, failText: failText };
