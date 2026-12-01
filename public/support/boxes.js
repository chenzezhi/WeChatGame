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
 * boxes.build(对象数组, screenW, screenH);
 *     → 每个对象多出一个 rect（绝对矩形，像素）
 * ==============================================*/

/* ==================== 约定 ====================
 * 父写空或 "-"：挂在屏幕上，坐标按整块屏幕算
 * x / y 是子盒子的**左上角**，相对父盒子（跟网页的 left / top 一样）
 * w / h 是相对父盒子的比例，往右下长
 * x = 0, y = 0 就是贴在父盒子左上角
 * 父找不到：跳过这个对象并打日志，不猜位置
 * 先算根再算子（两趟），这样父子顺序无所谓
 * ==============================================*/

// 算一个盒子的绝对矩形
// obj        - 对象，含 x / y / w / h（0~1）
// parentRect - 父盒子的绝对矩形，像素
// 返回 { x, y, w, h }，像素；比例不是数字时返回 null
function place(obj, parentRect) {
  // 表里读出来的值是字符串，这里统一转数字，乘法不靠隐式转换
  var rx = Number(obj.x);
  var ry = Number(obj.y);
  var rw = Number(obj.w);
  var rh = Number(obj.h);

  if (isNaN(rx) || isNaN(ry) || isNaN(rw) || isNaN(rh)) {
    console.error('[boxes] ' + obj.名称 + ' 的 x/y/w/h 有不是数字的，跳过');
    return null;
  }

  var w = parentRect.w * rw;
  var h = parentRect.h * rh;

  // 左上角 + 宽高：数字给多大，盒子就往下往右长多少
  return {
    x: parentRect.x + parentRect.w * rx,
    y: parentRect.y + parentRect.h * ry,
    w: w,
    h: h,
  };
}

// 给每个对象算出绝对矩形
// list    - 对象数组，对象要有 名称 / 父 / x / y / w / h
// screenW - 屏幕逻辑宽，像素
// screenH - 屏幕逻辑高，像素
// 返回 同一个数组，对象上多了 rect
function build(list, screenW, screenH) {
  if (!list || !list.length) return list;

  var root = { x: 0, y: 0, w: screenW, h: screenH };
  var byName = {};
  var i;

  console.log('[boxes] 屏幕 ' + Math.round(screenW) + 'x' + Math.round(screenH));

  for (i = 0; i < list.length; i++) byName[list[i].名称] = list[i];

  // 第一趟：挂在屏幕上的
  for (i = 0; i < list.length; i++) {
    var o = list[i];
    if (!o.父 || o.父 === '-') o.rect = place(o, root);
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

    c.rect = place(c, p.rect);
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
