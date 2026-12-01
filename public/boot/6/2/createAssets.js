'use strict';

/* ==================== 功能 ====================
 * 第 6 步 2 造素材 —— 按清单把文件变成对象，登记到 assets。
 *
 * 分叉只在本文件的下一行：图片走图片线，别的类型以后再加。
 * 全部加载完才 mark('assets')，后面几步才继续。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var watch = require('../../readyWatch.js');
var loadAssets = require('../../../support/loadAssets.js');

/* ==================== 约定 ====================
 * 输入：runtime 的 'data'（rows 里类型是 image / audio 的行）
 * 产出：runtime 的 'assets'（名字 → 素材）
 * 不管画、不管布局：这里只把文件变成对象
 * 无论成功失败都要 mark('assets')，否则第 3 小步永远等不到
 * ==============================================*/

// 从统一的对象数组里挑出素材行：类型是 image 或 audio 的
var data = runtime.get('data');
var rows = (data && data.rows) || [];

var list = [];

for (var i = 0; i < rows.length; i++) {
  var t = rows[i]['类型'];
  if (t !== 'image' && t !== 'audio') continue;

  list.push({
    name: rows[i]['名字'],
    type: t,
    path: rows[i]['路径'],
  });
}

// 打点：先把清单报出来，卡住时一眼知道是哪一步
console.log('[assets] 待载入 ' + list.length + ' 个：' +
  list.map(function (x) { return x.name; }).join(','));

// 全部加载结束后一次性登记，再报就绪
loadAssets.load(list, function (err, assets) {
  if (err) console.error('[assets] ' + err.message);

  runtime.set('assets', assets || {});
  watch.mark('assets');

  // 打点：加载了几个、名字是什么
  var names = [];
  for (var k in (assets || {})) names.push(k);
  console.log('[assets] 载入 ' + names.length + ' 个：' + names.join(','));
});
