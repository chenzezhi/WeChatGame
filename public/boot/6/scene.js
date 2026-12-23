'use strict';

/* ==================== 功能 ====================
 * 第 6 步 场景 —— 把数据、素材、对象装成能跑的场景。
 *
 * 只做三小步：读数据 → 造素材 → 建对象，最后 mark('scene') 放行第 7 步。
 * 编排文件：只出现引入的顺序，不出现实现。
 * ==============================================*/

var watch = require('../readyWatch.js');

watch.onReady('files', function () {
  try {
    require('./1/readData.js');
    require('./2/createAssets.js');

    watch.onReady('assets', function () {
      try {
        require('./3/createObjects.js');
        watch.mark('scene');
      } catch (e) {
        require('../drawError.js').show(e);
      }
    });
  } catch (e) {
    require('../drawError.js').show(e);
  }
});
