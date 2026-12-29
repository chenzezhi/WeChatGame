'use strict';

/* ==================== 功能 ====================
 * 拖动提示 —— 拖起来时屏幕正上方那一行武器属性，松手清空。
 *
 * 怎么用：dragInfo.show(拖动 id);  dragInfo.hide();
 * 约定：文字用 role: dragInfo 那一行显示；字段名当标签（name / lv / dmg / shots / speed），
 *       数值一律从武器表查；不认识格子 / 商店。
 * ==============================================*/

var state = require('./state.js');
var rowUtil = require('./rowUtil.js');
var cardStats = require('./cardStats.js');

// 正在拖的这一组：武器名 + 等级（格子卡记在 card 上，商店卡看 role: icon 那一行）
function weaponOf(id) {
  var card = state.cardById[id];
  if (card) return { name: card.weapon, level: card.level };

  var names = state.bySlotNames[id] || [];

  for (var n = 0; n < names.length; n++) {
    var row = state.rowOf[names[n]];
    if (row && row.role === 'icon') return { name: row.weapon, level: row.level };
  }

  throw new Error('[drag] no icon row for ' + id);
}

// 显示这一组的属性
function show(id) {
  var use = weaponOf(id);
  var w = cardStats.weaponRow(use.name, use.level);

  rowUtil.roleRow('dragInfo').text =
    w.name + ' lv' + w.level + '  dmg ' + w.damage + '  shots ' + w.shots + '  speed ' + w.speed;
}

// 清空那一行
function hide() {
  rowUtil.roleRow('dragInfo').text = '';
}

module.exports = {
  show: show,
  hide: hide,
};
