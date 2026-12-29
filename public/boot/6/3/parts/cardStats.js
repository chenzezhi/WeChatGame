'use strict';

/* ==================== 功能 ====================
 * 卡牌数值 —— 按卡上的 weapon + level 查表：图标、底座颜色、角标数量、下一级。
 *
 * 怎么用：cardStats.fillAll();  cardStats.sync(slot);  cardStats.weaponRow('blade', 1)
 * 约定：武器表的行写 weapon: true；卡牌行写 weapon: '名字'（字符串）+ level，
 *       图标（icon）和角标文字（×shots）由武器表补，底座颜色（frame）由 cardBase 表补；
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

// 等级对应的底座那一行（data/cardBase.js：base: true 的行）
// level - 等级
function baseRow(level) {
  for (var i = 0; i < state.rows.length; i++) {
    var r = state.rows[i];

    if (r.base === true && r.level === level) return r;
  }

  throw new Error('[card] no base frame for lv' + level);
}

// 卡位上的卡用的是哪把武器（role: icon 那一行）
// slot - 卡位号；返回 { weapon, level }
function slotWeapon(slot) {
  for (var i = 0; i < state.rows.length; i++) {
    var r = state.rows[i];

    if (r.slot !== slot || r.role !== 'icon') continue;

    if (typeof r.weapon !== 'string') throw new Error('[card] slot ' + slot + ' missing weapon');

    return { weapon: r.weapon, level: r.level };
  }

  throw new Error('[card] slot ' + slot + ' has no row with role: icon');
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
  var level = null;
  var n;

  for (n = 0; n < state.rows.length; n++) {
    var card = state.rows[n];

    if (card.slot !== slot || card.role !== 'icon') continue;

    if (typeof card.weapon !== 'string') throw new Error('[card] slot ' + slot + ' missing weapon');

    w = weaponRow(card.weapon, card.level);
    level = card.level;
    card.frame = w.icon;
  }

  if (!w) throw new Error('[card] slot ' + slot + ' has no row with role: icon');

  var base = baseRow(level).frame;

  for (n = 0; n < state.rows.length; n++) {
    var row = state.rows[n];
    if (row.slot !== slot) continue;

    if (row.role === 'base') row.frame = base;

    // 一次打 0 发（补耐久 / 加速）就不显示角标
    if (row.role === 'count') row.text = w.shots ? '×' + w.shots : '';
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
  baseRow: baseRow,
  slotWeapon: slotWeapon,
  sync: sync,
  fillAll: fillAll,
};
