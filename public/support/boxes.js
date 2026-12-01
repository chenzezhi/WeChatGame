'use strict';

/* ==================== 功能 ====================
 * 盒子 —— 尺寸和位置：一个盒子多大、在父盒子里落在哪。
 *
 * 两根轴各自决定"固定"还是"弹性"：
 *   固定轴（写了 宽 / 高）  子在这一轴上的尺寸是"相对父的比例"
 *   弹性轴（没写 宽 / 高）  子在这一轴上的尺寸是"短边比例"（绝对量），父由子撑开
 * 两种可以混：宽写死、高随内容 —— 这是最常用的一种。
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
 *     给了它，只写一个尺寸就能按素材比例算出另一个
 * ==============================================*/

/* ==================== 约定 ====================
 * 位置     横坐标 / 纵坐标 = 左上角，相对父盒子；父写空或 "-" 就相对屏幕
 * 尺寸     写了的轴 = 固定；没写的轴 = 弹性，由内容撑开
 * 尺子     固定轴：比例 × 父这一轴的长度
 *          弹性轴：比例 × 屏幕短边（弹性父的尺寸要由子算，子再相对父就循环了）
 * 素材     某一轴既没写又撑不开 → 用素材比例补（整张图或图集帧）
 *          两轴都没有、也没有素材比例 → 报错跳过
 * 排列     父写了 排列（横 / 竖）时，子不写坐标，位置由排列算
 *          弹性容器**必须**写 排列：没有排列就没人能撑开它
 * 交叉轴   子项保持自己的尺寸，从内边距处开始排 —— 不拉伸，拉伸就是变形
 * 固定容器 子项超出容器范围不做裁切（裁切是队列的事，以后再加）
 * ==============================================*/

var layout = require('./layout.js');

// 取一个比例值；空字符串和 "-" 都当没写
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
  var d = String(obj['排列'] === undefined ? '' : obj['排列']).trim();
  if (d === '横' || d === '竖') return d;
  return null;
}

// 取"没写"的认定：非数字一律当没写
function num(v) {
  return isFinite(v) ? Number(v) : NaN;
}

// 一个对象的声明尺寸 —— 只看数据，不看内容
// 返回 { autoW, autoH, lenW, lenH, bad }
//      autoW  宽没写 → 这一轴弹性，由内容撑开
//      lenW   宽多少像素；弹性轴上是 NaN
//      bad    父找不到之类的硬错误
function declOf(env, i) {
  if (env.decl[i]) return env.decl[i];

  var o = env.list[i];
  var who = o['名字'] || '?';
  var p = o['父'] || '-';
  var pw = NaN;
  var ph = NaN;
  var autoPW = true;
  var autoPH = true;

  // 先占位：父子互相引用时不至于无限递归
  env.decl[i] = { autoW: true, autoH: true, lenW: NaN, lenH: NaN, bad: false };

  if (p === '-') {
    pw = env.sw;
    ph = env.sh;
    autoPW = false;
    autoPH = false;
  } else {
    var pi = env.byName[p];

    if (pi === undefined) {
      console.error('[boxes] ' + who + ' 的父「' + p + '」找不到，跳过');
      env.decl[i] = { autoW: true, autoH: true, lenW: NaN, lenH: NaN, bad: true };
      return env.decl[i];
    }

    var pd = declOf(env, pi);
    pw = pd.lenW;
    ph = pd.lenH;
    autoPW = pd.autoW;
    autoPH = pd.autoH;

    // 父这一轴是弹性的，但父**不是排列容器**：它的长度由素材比例定死了（已知），
    // 子项就该按「相对父」的比例算，不该退回短边（否则高 0.44 会变成屏幕的 44%）
    // 只有排列容器（尺寸由内容算）才必须用绝对量，避免循环依赖
    if ((autoPW || autoPH) && !flowDir(env.list[pi])) {
      var ps = sizeOf(env, pi);

      if (ps) {
        if (autoPW) { pw = ps.w; autoPW = false; }
        if (autoPH) { ph = ps.h; autoPH = false; }
      }
    }
  }

  var rw = ratio(o['宽']);
  var rh = ratio(o['高']);

  // 父这一轴固定 → 比例 × 父长度；父这一轴弹性 → 比例 × 短边（绝对量）
  var lenW = isNaN(rw) ? NaN : ((autoPW || isNaN(pw)) ? env.base * rw : pw * rw);
  var lenH = isNaN(rh) ? NaN : ((autoPH || isNaN(ph)) ? env.base * rh : ph * rh);

  env.decl[i] = {
    autoW: isNaN(lenW),
    autoH: isNaN(lenH),
    lenW: lenW,
    lenH: lenH,
    bad: false,
  };

  return env.decl[i];
}

// 一个对象自己的尺寸（像素）
// 弹性轴：排列容器由内容撑开，别的用素材比例补
// 返回 { w, h }；定不下来返回 null（已打日志）
function sizeOf(env, i) {
  if (env.size[i] !== undefined) return env.size[i];

  var o = env.list[i];
  var who = o['名字'] || '?';
  var d = declOf(env, i);

  if (d.bad) {
    env.size[i] = null;
    return null;
  }

  var w = d.lenW;
  var h = d.lenH;

  if (d.autoW || d.autoH) {
    var dir = flowDir(o);

    if (dir) {
      // 排列容器：弹性轴由内容撑开
      var c = contentOf(env, i);
      if (d.autoW) w = c.w;
      if (d.autoH) h = c.h;
    } else if (d.autoW && d.autoH) {
      console.error('[boxes] ' + who + ' 宽高都没写，也没有排列：弹性盒子必须写 排列，跳过');
      env.size[i] = null;
      return null;
    }
  }

  // 还缺的，用素材比例补
  if (isNaN(w) || isNaN(h)) {
    var a = env.aspectOf ? env.aspectOf(o) : null;

    if (a && a.w > 0 && a.h > 0) {
      if (isNaN(w) && !isNaN(h)) w = h * (a.w / a.h);
      if (isNaN(h) && !isNaN(w)) h = w * (a.h / a.w);
    }
  }

  if (isNaN(w) || isNaN(h)) {
    console.error('[boxes] ' + who + ' 的尺寸定不下来：缺尺寸又拿不到素材比例，跳过');
    env.size[i] = null;
    return null;
  }

  env.size[i] = { w: w, h: h };
  return env.size[i];
}

// 排列容器的内容：子项的相对矩形 + 内容撑出来的总尺寸
// 只算一次 —— 上层拿尺寸、下层摆位置，用的必须是同一份结果
function contentOf(env, i) {
  if (env.content[i] !== undefined) return env.content[i];

  var o = env.list[i];
  var dir = flowDir(o);
  var row = dir === '横';
  var d = declOf(env, i);

  var kids = env.children[o['名字']] || [];
  var items = [];
  var order = [];
  var k;

  // 主方向（排列方向）和内边距的尺子
  var mainRef = row ? d.lenW : d.lenH;    // 主轴固定才有长度，弹性是 NaN
  var crossRef = row ? d.lenH : d.lenW;

  for (k = 0; k < kids.length; k++) {
    var ci = kids[k];
    var s = sizeOf(env, ci);
    if (!s) continue;

    var mr = ratio(env.list[ci]['外边距']);
    var margin = isNaN(mr) ? 0 : (isNaN(mainRef) ? env.base * mr : mainRef * mr);

    items.push({
      主: row ? s.w : s.h,
      交叉: row ? s.h : s.w,
      边距: margin,
    });
    order.push(ci);
  }

  var padR = ratio(o['内边距']);
  if (isNaN(padR) || padR < 0) padR = 0;

  var packed = layout.pack(items, {
    方向: dir,
    内边距: isNaN(mainRef) ? env.base * padR : mainRef * padR,
    交叉内边距: isNaN(crossRef) ? env.base * padR : crossRef * padR,
    边距模式: String(o['边距模式'] === undefined ? '0' : o['边距模式']).trim() || '0',
  });

  env.content[i] = {
    rects: packed.rects,
    kids: order,
    w: isNaN(d.lenW) ? packed.w : d.lenW,   // 固定轴用声明长度，弹性轴用撑开的
    h: isNaN(d.lenH) ? packed.h : d.lenH,
  };

  return env.content[i];
}

// 放一个对象：矩形已定，再往下放它的子项
function place(env, i, rect) {
  var o = env.list[i];
  var kids = env.children[o['名字']] || [];
  var dir;

  o.rect = rect;

  if (!kids.length) return;

  dir = flowDir(o);

  // 有排列：位置全由排列算
  if (dir) {
    var c = contentOf(env, i);
    var n = Math.min(c.kids.length, c.rects.length);

    for (var k = 0; k < n; k++) {
      var r = c.rects[k];
      place(env, c.kids[k], {
        x: rect.x + r.x,
        y: rect.y + r.y,
        w: r.w,
        h: r.h,
      });
    }

    return;
  }

  // 没有排列：子项照 横坐标 / 纵坐标 放在父盒子里
  for (var m = 0; m < kids.length; m++) placeByCoord(env, kids[m], rect);
}

// 用坐标放一个对象（父没有排列时走这条）
function placeByCoord(env, i, parentRect) {
  var o = env.list[i];
  var who = o['名字'] || '?';
  var rx = ratio(o['横坐标']);
  var ry = ratio(o['纵坐标']);

  if (isNaN(rx) || isNaN(ry)) {
    console.error('[boxes] ' + who + ' 的 横坐标 / 纵坐标 缺了或不是数字，跳过');
    return;
  }

  var s = sizeOf(env, i);
  if (!s) return;

  place(env, i, {
    x: parentRect.x + parentRect.w * rx,
    y: parentRect.y + parentRect.h * ry,
    w: s.w,
    h: s.h,
  });
}

// 给每个对象算出绝对矩形
// list     - 对象数组，对象要有 名称 / 父 / 横坐标 / 纵坐标 / 宽 / 高
// screenW  - 屏幕逻辑宽，像素
// screenH  - 屏幕逻辑高，像素
// aspectOf - 可选，function (obj) → { w, h } 原图尺寸
// 返回 同一个数组，对象上多了 rect
function build(list, screenW, screenH, aspectOf) {
  if (!list || !list.length) return list;

  var env = {
    list: list,
    sw: num(screenW) || 0,
    sh: num(screenH) || 0,
    base: Math.min(num(screenW) || 0, num(screenH) || 0),
    aspectOf: (typeof aspectOf === 'function') ? aspectOf : null,
    byName: {},
    children: {},
    decl: [],
    size: [],
    content: [],
  };

  var i;

  for (i = 0; i < list.length; i++) {
    var o = list[i];
    var p = o['父'] || '-';

    env.byName[o['名字']] = i;
    if (!env.children[p]) env.children[p] = [];
    env.children[p].push(i);
  }

  console.log('[boxes] 屏幕 ' + Math.round(env.sw) + 'x' + Math.round(env.sh) +
    '，短边 ' + Math.round(env.base));

  // 从屏幕往下逐层放
  var root = { x: 0, y: 0, w: env.sw, h: env.sh };
  var top = env.children['-'] || [];

  for (i = 0; i < top.length; i++) placeByCoord(env, top[i], root);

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
