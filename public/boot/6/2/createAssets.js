'use strict';

/* ==================== 功能 ====================
 * 第 6 步 2 造素材 —— 把数据里写了 image 的行交给素材加载，登记到 assets。
 *
 * 怎么用：readData 之后 require 一次；加载完 mark('assets') 放行下一小步。
 * 产出：runtime 的 'assets'（图片路径 → { img, frames }）。
 * 约定：只把文件变成对象，不管画、不管布局。
 * ==============================================*/

var runtime = require('../../../support/runtime.js');
var watch = require('../../readyWatch.js');
var loadAssets = require('../../../support/loadAssets.js');

var data = runtime.get('data');
if (!data) throw new Error('[assets] no data: readData did not run');

// 清单：数据里写了 image 的行，同一个路径只加载一次
var list = [];
var seen = {};

for (var i = 0; i < data.rows.length; i++) {
  var path = data.rows[i].image;

  if (!path) continue;
  if (seen[path]) continue;
  seen[path] = true;

  list.push({ name: path, type: 'image', path: path });
}

// 加载结束后一次性登记，再报就绪
loadAssets.load(list, function (err, assets) {
  if (err) console.error('[assets] ' + err.message);

  runtime.set('assets', assets || {});
  watch.mark('assets');

  console.log('[assets] ' + list.length + ' image(s)');
});
