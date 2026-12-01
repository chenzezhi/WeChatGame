'use strict';

/* ==================== 功能 ====================
 * 按清单批量载入素材 —— 全部结束后一次性交出结果。
 *
 * 清单来自 6-1 读出来的结构，这里只负责"分派 + 汇总"。
 * 分叉只在本文件内部：图片走 readImage，别的类型以后再加。
 * ==============================================*/

/* ==================== 用法 ====================
 * var loadAssets = require('./loadAssets.js');
 *
 * loadAssets.load(list, function (err, assets) {
 *   assets.bg   → { img, frames }
 * });
 *
 * list 的形状
 *     [ { name: 'bg', type: 'image', path: 'public/assets/mapBg/mb1.jpg' } ]
 * ==============================================*/

/* ==================== 约定 ====================
 * 现在只支持 type = 'image'；其它类型打日志跳过，不中断流程
 * 一个加载失败不影响其它项目，最后统一报错
 * 一定回调一次：全部结束（成功或失败）之后
 * 返回的 assets 是"名字 → 素材"，没加载成功的就没有这一项
 * ==============================================*/

var readImage = require('./readImage.js');
var readAudio = require('./readAudio.js');

// 批量载入
// list - 素材清单 [{ name, type, path }]
// cb   - function (err, assets){}；有失败项时 err 非空，但 assets 仍然可用
function load(list, cb) {
  var assets = {};
  var left = list.length;
  var failed = 0;

  // 空清单直接回调，调用方不用判空
  if (!left) {
    cb(null, assets);
    return;
  }

  // 每项结束时减一，减到 0 才算全部结束
  function done() {
    left--;
    if (left > 0) return;

    if (failed) cb(new Error(failed + ' 个素材加载失败'), assets);
    else cb(null, assets);
  }

  // 兜底：3 秒还没齐就先往下走（某个素材永不回调时，不至于黑屏卡死）
  if (typeof setTimeout === 'function') {
    setTimeout(function () {
      if (left <= 0) return;

      console.error('[assets] 有 ' + left + ' 个素材没回调，先继续');
      left = 0;
      cb(failed ? new Error(failed + ' 个素材加载失败') : null, assets);
    }, 3000);
  }

  list.forEach(function (item) {
    // 类型分派：图片走图片线，音频走音频线，别的暂时不认
    if (item.type === 'image') {
      readImage.load(item.path, finish);
    } else if (item.type === 'audio') {
      readAudio.load(item.path, finish);
    } else {
      console.error('[assets] 暂不支持的类型 ' + item.type + '：' + item.name);
      failed++;
      done();
      return;
    }

    // 两条线共用的收尾：成功就登记，失败就计数
    function finish(err, asset) {
      if (err) {
        // 失败要带路径：光有名字看不出是文件不在还是路径写错
        console.error('[assets] ' + item.name + '（' + item.path + '）：' + err.message);
        failed++;
      } else {
        assets[item.name] = asset;
      }

      // 打点：每个素材完成都报一行，卡住时最后一行就是卡住的点
      console.log('[assets] 完成 ' + item.name);

      done();
    }
  });
}

module.exports = {
  load: load,
};
