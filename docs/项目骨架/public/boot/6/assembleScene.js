'use strict';

/* ==================== 功能 ====================
 * 第 6 步 组装游戏场景 —— 把数据、素材、对象装成能跑的场景。
 *
 * 这里只排顺序，不写业务。素材是异步的，所以中间要停一次等就绪。
 * ==============================================*/

// 子步骤 1 读数据：棋盘文本、配置表 → 内存结构
require('./readData.js');

// 子步骤 2 创建素材对象：建图集/图片/音频的持有者，发起加载
require('./createAssets.js');

// 素材就绪后继续（整个组装过程唯一的异步继续点）
require('../readyWatch.js').onReady('assets', function () {
  // 子步骤 3 创建游戏对象：棋盘、商店、单位、战斗、视图 + 算布局
  require('./createObjects.js');

  // 子步骤 4 接上事件：事件 → 表现 / 声音（读 data/wire）
  require('./bindWire.js');

  // 通知外面：场景好了，可以启动循环
  require('../readyWatch.js').mark('scene');
});
