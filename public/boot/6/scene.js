'use strict';

/* ==================== 功能 ====================
 * 第 6 步 场景 —— 把数据、素材、对象装成能跑的场景。
 *
 * 这里只排顺序，不写业务。整条装配链有两处异步，所以有两个等待点。
 * ==============================================*/

var watch = require('../readyWatch.js');

/* ==================== 约定 ====================
 * 只在"文件可读"之后才开始：分包是异步下载的，早一步读就会读空
 * 两处异步等待：
 *     1 等第 5 步 mark('files')   分包下载完
 *     2 等 6-2 mark('assets')     素材加载完
 * 最后 mark('scene')，主文件靠它启动循环
 * 子步骤顺序：读数据 → 造素材 → 建对象 → 接线 → 触摸
 *     接线先于触摸：先把“听到之后做什么”挂好，再让手指能产生事件
 * 每一段都包 try/catch：回调是异步执行的，主文件的 try 接不住这里
 * ==============================================*/

// 等分包下载完：文件可读之后再装场景
watch.onReady('files', function () {
  try {
    // ── 旧数据那一段：暂时注释掉，只换"数据"这一层
    //    想回到旧版本：把下面这些注释去掉，并把 dev 那一行注释掉
    //
    // 子步骤 1 读数据：所有表 → rows，图集 → frames
    // require('./1/readData.js');
    //
    // 子步骤 2 创建素材对象：按清单加载，全部就绪才 mark('assets')
    // require('./2/createAssets.js');
    //
    // 素材就绪后继续（整条装配链的第二个异步点）
    // watch.onReady('assets', function () {
    //   try {
    //     子步骤 3 创建游戏对象：造场景 + 报名渲染队列
    //     require('./3/createObjects.js');
    //     子步骤 4 接上事件：事件 → 表现 / 声音
    //     require('./4/bindWire.js');
    //     子步骤 5 接上触摸：手指 → 命中的是谁 → 事件
    //     require('./5/bindTouch.js');
    //     子步骤 6 装上商店玩法
    //     require('./6/play.js');
    //     子步骤 7 装上战斗
    //     require('./7/wave.js');
    //     子步骤 8 装上菜单
    //     require('./8/menu.js');
    //     子步骤 9 地图装饰
    //     require('./9/scenery.js');
    //     子步骤 10 HUD
    //     require('./10/hud.js');
    //     子步骤 11 宝箱抽奖
    //     require('./11/chest.js');
    //     子步骤 12 覆盖层
    //     require('./12/overlay.js');
    //     子步骤 13 声音
    //     require('./13/sound.js');
    //     子步骤 14 背景音乐
    //     require('./14/bgm.js');
    //   } catch (e) {
    //     require('../drawError.js').show(e);
    //   }
    // });

    // ── 新数据那一段：只跑调试数据 + 新工具，屏幕干净
    require('../../dev/6-scene.js');
  } catch (e) {
    require('../drawError.js').show(e);
  }
});
