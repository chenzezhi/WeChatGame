'use strict';

/* ==================== 功能 ====================
 * 盒子 —— 父盒子和子盒子的位置换算。
 *
 * 子盒子的坐标两种来源：
 *   ① 自己写 x / y：相对父盒子的左上角
 *   ② 父盒子写了"排列"：自己只写尺寸，位置由排列算出来
 *
 * 只算矩形，不画、不认识盒子装的是什么。
 * ==============================================*/

/* ==================== 用法 ====================
 * var boxes = require('./boxes.js');
 *
 * boxes.build(对象数组, screenW, screenH, aspectOf);
 *     → 每个对象多出一个 rect（绝对矩形，像素）
 *
 * aspectOf 可选：function (obj) → { w, h } 原图尺寸（像素）
 *     给了它，只写宽度或只写高度就能等比算出另一边
 * ==============================================*/

/* ==================== 约定 ====================
 * 父写空或 "-"：挂在屏幕上，坐标按整块屏幕算
 * x / y 是子盒子的**左上角**，相对父盒子（跟网页 left / top 一样）
 * w / h 是相对父盒子的比例，往右下长
 * 只写一个尺寸：另一个按原图比例算出来（需要 aspectOf）
 * 父写了"排列"（横 / 竖）时，子对象不用写 x / y，位置由排列算
 * 排列用到的字段：父写 排列 / 内边距 / 边距模式，子写 w 和 外边距
 * ==============================================*/

var layout = require('./layout.js');

// 取一个比例值；空字符串当成"没写"
// v - 表里读出来的原始值
// 返回 数字，或 NaN 表示没写
function ratio(v) {
  var s = String(v === undefined || v === null ? '' : v).trim();
  if (!s || s === '-') return NaN;
  return Number(s);
}

// 这个容器是不是用排列排布子对象
// obj - 对象
// 返回 '横' / '竖' / null
function flowDir(obj) {
  var d = String(obj.排列 === undefined ? '' : obj.排列).trim();
  if (d === '横' || d === '竖') return d;
  return null;
}

// 算一个盒子的绝对矩形
// obj        - 对象，含 x / y / w / h（0~1）
// parentRect - 父盒子的绝对矩形，像素
// aspectOf   - function (obj) → { w, h } 原图尺寸；可省略
// 返回 { x, y, w, h }，像素；算不出来返回 null
function place(obj, parentRect, aspectOf) {
  // 读数据字段（中文），后面的计算全用英文变量
  var rx = ratio(obj['横坐标']);
  var ry = ratio(obj['纵坐标']);
  var rw = ratio(obj['宽']);
  var rh = ratio(obj['高']);
  var who = obj['名字'] || '?';

  // 位置必须有，缺了就不知道该放哪
  if (isNaN(rx) || isNaN(ry)) {
    console.error('[boxes] ' + who + ' 的 横坐标/纵坐标 缺了或不是数字，跳过');
    return null;
  }

  var hasW = !isNaN(rw);
  var hasH = !isNaN(rh);

  if (!hasW && !hasH) {
    console.error('[boxes] ' + who + ' 的 宽/高 都缺了，没法猜尺寸，跳过');
    return null;
  }

  // 只写了一个：按原图比例补另一个
  if (hasW !== hasH) {
    var a = (typeof aspectOf === 'function') ? aspectOf(obj) : null;

    if (!a || !(a.w > 0) || !(a.h > 0)) {
      console.error('[boxes] ' + who + ' 只写了一个尺寸，但拿不到原图比例，跳过');
      return null;
    }

    if (hasW) {
      var wPx = parentRect.w * rw;
      rh = (wPx * a.h / a.w) / parentRect.h;
    } else {
      var hPx = parentRect.h * rh;
      rw = (hPx * a.w / a.h) / parentRect.w;
    }
  }

  // 左上角 + 宽高：数字给多大，盒子就往下往右长多少
  return {
    x: parentRect.x + parentRect.w * rx,
    y: parentRect.y + parentRect.h * ry,
    w: parentRect.w * rw,
    h: parentRect.h * rh,
  };
}

// 把某个容器的子对象按排列算出来
// children - 子对象数组，按表里的顺序
// rect     - 已经算好的容器矩形，像素
// opts     - { 方向, 内边距, 边距模式 }
function placeByFlow(children, rect, opts) {
  if (!children.length) return;

  var items = [];
  var i;

  for (i = 0; i < children.length; i++) {
    var c = children[i];
    var size = ratio(c['宽']);
    var other = ratio(c['高']);

    // 排列方向上必须给尺寸；没给就跳过这一个
    if (isNaN(size)) {
      console.error('[boxes] ' + (c['名字'] || '?') + ' 在排列里但没写 宽，跳过');
      continue;
    }

    items.push({ 尺寸: size, 外边距: ratio(c.外边距) || 0, obj: c, 交叉: other });
  }

  if (!items.length) return;

  var rects = layout.flow(rect, items, opts);

  for (i = 0; i < items.length && i < rects.length; i++) {
    var r = rects[i];

    // 横排时 h 决定高度占容器内高的比例；不写就撑满
    if (opts.方向 !== '竖' && !isNaN(items[i].交叉)) {
      r.h = r.h * items[i].交叉;
    }

    items[i].obj.rect = r;
  }
}

// 给每个对象算出绝对矩形
// list     - 对象数组，对象要有 名称 / 父 / x / y / w / h
// screenW  - 屏幕逻辑宽，像素
// screenH  - 屏幕逻辑高，像素
// aspectOf - 可选，function (obj) → { w, h } 原图尺寸
// 返回 同一个数组，对象上多了 rect
function build(list, screenW, screenH, aspectOf) {
  if (!list || !list.length) return list;

  var root = { x: 0, y: 0, w: screenW, h: screenH };
  var byName = {};
  var children = {};
  var i;

  console.log('[boxes] 屏幕 ' + Math.round(screenW) + 'x' + Math.round(screenH));

  for (i = 0; i < list.length; i++) {
    var o = list[i];
    byName[o['名字']] = o;

    var p = o.父 || '-';
    if (!children[p]) children[p] = [];
    children[p].push(o);
  }

  // 第一趟：挂在屏幕上的
  for (i = 0; i < list.length; i++) {
    var r0 = list[i];
    if (!r0.父 || r0.父 === '-') r0.rect = place(r0, root, aspectOf);
  }

  // 第二趟：挂在盒子里的
  // 父用排列的，交给排列；父没用排列的，照 x/y 放
  for (i = 0; i < list.length; i++) {
    var c = list[i];
    if (!c.父 || c.父 === '-' || c.rect) continue;

    var parent = byName[c.父];
    if (!parent || !parent.rect) {
      console.error('[boxes] ' + (c['名字'] || '?') + ' 的父「' + c.父 + '」找不到或没算出来，跳过');
      continue;
    }

    // 父有排列：这一趟先不算，等下面统一排
    if (flowDir(parent)) continue;

    c.rect = place(c, parent.rect, aspectOf);
  }

  // 第三趟：用排列的容器，一次性把子对象排好
  for (i = 0; i < list.length; i++) {
    var box = list[i];
    if (!box.rect) continue;

    var dir = flowDir(box);
    if (!dir) continue;

    var kids = (children[box['名字']] || []).slice();
    if (!kids.length) continue;

    placeByFlow(kids, box.rect, {
      方向: dir,
      内边距: ratio(box.内边距) || 0,
      边距模式: String(box.边距模式 || '').trim() || '0',
    });
  }

  // 打点：每个盒子最终落在哪（像素），排查位置问题用
  for (i = 0; i < list.length; i++) {
    var r = list[i].rect;
    if (!r) continue;
    console.log('[boxes] ' + list[i]['名字'] + ' → ' +
      Math.round(r.x) + ',' + Math.round(r.y) + ' ' +
      Math.round(r.w) + 'x' + Math.round(r.h));
  }

  return list;
}

module.exports = {
  build: build,
};
