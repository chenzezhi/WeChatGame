'use strict';

/* ==================== 功能 ====================
 * 卡牌数值 —— 按卡上的 weapon + level 去武器表查：图标、角标数量、下一级。
 *
 * 怎么用：cardStats.fillAll();  cardStats.sync(slot);  cardStats.weaponRow('blade', 1)
 * 约定：武器表的行写 weapon: true；卡牌行写 weapon: '名字'（字符串）+ level，
 *       图标（icon）和角标文字（×shots）都不写在卡位里，一律由武器表补；
 *       找不到武器行直接报错并指出是谁。
 * ==============================================*/

var state = require('./state.js');

// 武器行（名字 + 等级）
// name - 武器名；level - 等级
function weaponRow(name, level) {
  for (var i = 0; i < state.rows.length; i++) {
    var r = state.rows[i];

    if (r.weapon === true && r.name === name && r.level === level) return r;
  }

  throw new Error('[card] no weapon: ' + name + ' lv' + level);
}

// 下一级那一行（满级就没有）
// name - 武器名；level - 当前等级
// 返回 下一级的武器行 / null
function nextRow(name, level) {
  for (var i = 0; i < state.rows.length; i++) {
    var r = state.rows[i];

    if (r.weapon === true && r.name === name && r.level === level + 1) return r;
  }

  return null;
}

// 这一组卡（同一个 slot）有多少组
function slotList() {
  var out = [];

  for (var i = 0; i < state.rows.length; i++) {
    var row = state.rows[i];

    if (row.role === 'icon' && out.indexOf(row.slot) < 0) out.push(row.slot);
  }

  return out;
}

// 按武器表补这一组卡：图标帧 + 角标文字
// slot - 卡位号
// 返回 这一组用的武器行
function sync(slot) {
  var w = null;
  var n;

  for (n = 0; n < state.rows.length; n++) {
    var card = state.rows[n];

    if (card.slot !== slot || card.role !== 'icon') continue;

    if (typeof card.weapon !== 'string') throw new Error('[card] slot ' + slot + ' missing weapon');

    w = weaponRow(card.weapon, card.level);
    card.frame = w.icon;
  }

  if (!w) throw new Error('[card] slot ' + slot + ' has no row with role: icon');

  for (n = 0; n < state.rows.length; n++) {
    var label = state.rows[n];

    if (label.slot === slot && label.role === 'count') label.text = '×' + w.shots;
  }

  return w;
}

// 全部卡位都补一遍
function fillAll() {
  var list = slotList();

  for (var i = 0; i < list.length; i++) sync(list[i]);
}

module.exports = {
  weaponRow: weaponRow,
  nextRow: nextRow,
  sync: sync,
  fillAll: fillAll,
};
