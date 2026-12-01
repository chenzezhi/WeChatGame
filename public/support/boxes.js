'use strict';

/* ==================== 功能 ====================
 * 盒子 —— 父盒子和子盒子的位置换算。
 *
 * 子盒子的坐标是"相对父盒子"的：父盒子挪，子盒子自动跟着走。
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
 * 两个尺寸都没写：报错跳过，不猜
 * 位置必须写：x / y 缺一个就跳过
 * 父找不到：跳过并打日志，不猜位置
 * ==============================================*/

// 取一个比例值；空字符串、"--" 之类当成"没写"
// v - 表里读出来的原始值
// 返回 数字，或 NaN 表示没写
function ratio(v) {
  var s = String(v === undefined || v === null ? '' : v).trim();
  if (!s) return NaN;
  return Number(s);
}

// 算一个盒子的绝对矩形
// obj        - 对象，含 x / y / w / h（0~1，w 或 h 可以缺一个）
// parentRect - 父盒子的绝对矩形，像素
// aspectOf   - function (obj) → { w, h } 原图尺寸；可省略
// 返回 { x, y, w, h }，像素；算不出来返回 null
function place(obj, parentRect, aspectOf) {
  var rx = ratio(obj.x);
  var ry = ratio(obj.y);
  var rw = ratio(obj.w);
  var rh = ratio(obj.h);

  // 位置必须有，缺了就不知道该放哪
  if (isNaN(rx) || isNaN(ry)) {
    console.error('[boxes] ' + obj.名称 + ' 的 x/y 缺了或不是数字，跳过');
    return null;
  }

  var hasW = !isNaN(rw);
  var hasH = !isNaN(rh);

  if (!hasW && !hasH) {
    console.error('[boxes] ' + obj.名称 + ' 的 w/h 都缺了，没法猜尺寸，跳过');
    return null;
  }

  // 只写了一个：按原图比例补另一个
  if (hasW !== hasH) {
    var a = (typeof aspectOf === 'function') ? aspectOf(obj) : null;

    if (!a || !(a.w > 0) || !(a.h > 0)) {
      console.error('[boxes] ' + obj.名称 + ' 只写了一个尺寸，但拿不到原图比例，跳过');
      return null;
    }

    if (hasW) {
      // 像素宽定了 → 像素高按比例 → 换回相对父高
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

// 给每个对象算出绝对矩形
// list    - 对象数组，对象要有 名称 / 父 / x / y / w / h
// screenW - 屏幕逻辑宽，像素
// screenH - 屏幕逻辑高，像素
// aspectOf - 可选，function (obj) → { w, h } 原图尺寸
// 返回 同一个数组，对象上多了 rect
function build(list, screenW, screenH, aspectOf) {
  if (!list || !list.length) return list;

  var root = { x: 0, y: 0, w: screenW, h: screenH };
  var byName = {};
  var i;

  console.log('[boxes] 屏幕 ' + Math.round(screenW) + 'x' + Math.round(screenH));

  for (i = 0; i < list.length; i++) byName[list[i].名称] = list[i];

  // 第一趟：挂在屏幕上的
  for (i = 0; i < list.length; i++) {
    var o = list[i];
    if (!o.父 || o.父 === '-') o.rect = place(o, root, aspectOf);
  }

  // 第二趟：挂在盒子里的。父已经算好，子才能算
  for (i = 0; i < list.length; i++) {
    var c = list[i];
    if (!c.父 || c.父 === '-' || c.rect) continue;

    var p = byName[c.父];
    if (!p || !p.rect) {
      console.error('[boxes] ' + c.名称 + ' 的父「' + c.父 + '」找不到或没算出来，跳过');
      continue;
    }

    c.rect = place(c, p.rect, aspectOf);
  }

  // 打点：每个盒子最终落在哪（像素），排查位置问题用
  for (i = 0; i < list.length; i++) {
    var r = list[i].rect;
    if (!r) continue;
    console.log('[boxes] ' + list[i].名称 + ' → ' +
      Math.round(r.x) + ',' + Math.round(r.y) + ' ' +
      Math.round(r.w) + 'x' + Math.round(r.h));
  }

  return list;
}

module.exports = {
  build: build,
};
