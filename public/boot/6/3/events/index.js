'use strict';

/* ==================== 功能 ====================
 * 事件编排 —— 把 events/ 下每个事件文件收成一张表：要接哪些事件、收到后做什么。
 *
 * 怎么用：var events = require('./events/index.js');
 *        wireEvents.wire(events.rules, { assets: assets, actions: events.actions });
 * 约定：编排文件只出现顺序，不出现实现；一个事件一个文件，导出 { rules, actions }；
 *       动作名重名直接报错（不做兜底）。
 * ==============================================*/

var files = [
  require('./touchDown.js'),
  require('./touchMove.js'),
  require('./touchUp.js'),
  require('./touchTap.js'),
  require('./soundPlay.js'),
  require('./playerArrive.js'),
  require('./shopRefresh.js'),
  require('./battleStart.js'),
  require('./waveClear.js'),
];

var rules = [];
var actions = {};

for (var i = 0; i < files.length; i++) {
  var file = files[i];
  var n;

  for (n = 0; n < file.rules.length; n++) rules.push(file.rules[n]);

  for (var k in file.actions) {
    if (actions[k]) throw new Error('[events] duplicate action: ' + k);
    actions[k] = file.actions[k];
  }
}

module.exports = {
  rules: rules,
  actions: actions,
};
